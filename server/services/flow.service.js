// Lógica de negocio: flow (GastroFlow). Conteos, stock teórico, desvíos y mermas.
// Stock teórico = último conteo + compras − consumo por ventas − mermas (ROADMAP §9).
// Las funciones puras no tocan la base. Las async corren dentro del contexto de un tenant.
// No importa nada de margin (ADR 0002): solo usa el núcleo.
import Ingredient, { toNameKey } from '../models/Ingredient.js'
import Recipe from '../models/Recipe.js'
import Purchase from '../models/Purchase.js'
import Sale from '../models/Sale.js'
import StockCount from '../models/StockCount.js'
import WasteLog, { TRIM_TYPE } from '../models/WasteLog.js'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000

const round = (n, digits = 2) =>
  n === null || n === undefined || Number.isNaN(n)
    ? null
    : Math.round(n * 10 ** digits) / 10 ** digits
const httpError = (status, message) => Object.assign(new Error(message), { status })
const time = (d) => new Date(d).getTime()

// ── Funciones puras ─────────────────────────────────────────────────────────

/**
 * Último conteo de cada insumo. `counts` va ordenado del más nuevo al más viejo.
 * Con `before`, solo cuentan los conteos anteriores a esa fecha.
 * @returns {Map<string, {quantity:number, at:Date}>}
 */
export function latestBase(counts, before) {
  const base = new Map()
  for (const c of counts) {
    if (before && time(c.countedAt) >= time(before)) continue
    for (const l of c.lines) {
      const id = String(l.ingredientId)
      if (!base.has(id)) base.set(id, { quantity: l.quantity, at: c.countedAt })
    }
  }
  return base
}

/**
 * Stock teórico por insumo a la fecha `until`, partiendo de su conteo base.
 * Solo cuentan los movimientos posteriores al conteo base y hasta `until`.
 * El consumo usa la cantidad bruta (neta / rendimiento). Los despostes no descuentan.
 * Las ventas sin plato conocido no consumen nada: se cuentan en `unmatchedSales`.
 */
export function computeTheoretical({
  base,
  purchases = [],
  sales = [],
  wastes = [],
  recipes = [],
  ingredientsById,
  until = new Date()
}) {
  const end = time(until)
  const rows = new Map()
  for (const [id, b] of base) {
    rows.set(id, {
      ingredientId: id,
      base: b.quantity,
      baseAt: b.at,
      purchased: 0,
      consumed: 0,
      wasted: 0
    })
  }
  const rowAt = (ingredientId, date) => {
    const row = rows.get(String(ingredientId))
    const t = time(date)
    return row && t > time(row.baseAt) && t <= end ? row : null
  }

  for (const p of purchases) {
    const row = rowAt(p.ingredientId, p.date)
    if (row) row.purchased += p.quantity
  }
  for (const w of wastes) {
    if (w.type === TRIM_TYPE) continue
    const row = rowAt(w.ingredientId, w.date)
    if (row) row.wasted += w.quantity
  }

  const byId = new Map(recipes.map((r) => [String(r._id), r]))
  const byCode = new Map(recipes.filter((r) => r.externalCode).map((r) => [r.externalCode, r]))
  const byName = new Map(recipes.map((r) => [r.nameKey, r]))
  let unmatchedSales = 0
  for (const s of sales) {
    const recipe =
      (s.recipeId && byId.get(String(s.recipeId))) ||
      (s.externalCode && byCode.get(s.externalCode)) ||
      byName.get(toNameKey(s.itemName ?? '')) ||
      null
    if (!recipe) {
      unmatchedSales++
      continue
    }
    for (const item of recipe.items ?? []) {
      const row = rowAt(item.ingredientId, s.date)
      if (!row) continue
      const yieldOf = ingredientsById.get(String(item.ingredientId))?.yield || 1
      row.consumed += (s.quantity * item.quantity) / yieldOf
    }
  }

  const out = new Map()
  for (const r of rows.values()) {
    out.set(r.ingredientId, {
      ...r,
      purchased: round(r.purchased, 3),
      consumed: round(r.consumed, 3),
      wasted: round(r.wasted, 3),
      expected: round(r.base + r.purchased - r.consumed - r.wasted, 3)
    })
  }
  return { rows: out, unmatchedSales }
}

/** Diferencia entre lo contado y lo que debería haber. Negativo = faltante. */
export function classifyVariance(counted, expected, tolerancePercent) {
  const variance = round(counted - expected, 3) || 0
  const percent = expected > 0 ? round((variance / expected) * 100, 1) : null
  const beyond = variance !== 0 && (percent === null || Math.abs(percent) > tolerancePercent)
  const status = !beyond ? 'ok' : variance < 0 ? 'shortage' : 'surplus'
  return { variance, percent, status }
}

/**
 * Compara un conteo contra lo que debería haber según el conteo anterior de cada insumo.
 * Los insumos sin conteo anterior quedan con status 'noBase'.
 * `previous` sale de latestBase(counts, count.countedAt); `movements` = { purchases, sales, wastes }.
 */
export function buildVariance({
  count,
  previous,
  movements,
  recipes,
  ingredientsById,
  tolerancePercent
}) {
  const base = new Map()
  for (const line of count.lines) {
    const prev = previous.get(String(line.ingredientId))
    if (prev) base.set(String(line.ingredientId), prev)
  }
  const { rows, unmatchedSales } = computeTheoretical({
    base,
    ...movements,
    recipes,
    ingredientsById,
    until: count.countedAt
  })

  const lines = count.lines.map((line) => {
    const id = String(line.ingredientId)
    const ing = ingredientsById.get(id)
    const unitCost = ing?.unitCost ?? 0
    const common = {
      ingredientId: id,
      name: ing?.name ?? 'Insumo eliminado',
      baseUnit: ing?.baseUnit ?? null,
      unitCost,
      counted: line.quantity
    }
    const row = rows.get(id)
    if (!row) {
      return {
        ...common,
        status: 'noBase',
        base: null,
        baseAt: null,
        purchased: null,
        consumed: null,
        wasted: null,
        expected: null,
        variance: null,
        variancePercent: null,
        varianceCost: null
      }
    }
    const { variance, percent, status } = classifyVariance(
      line.quantity,
      row.expected,
      tolerancePercent
    )
    return {
      ...common,
      status,
      base: row.base,
      baseAt: row.baseAt,
      purchased: row.purchased,
      consumed: row.consumed,
      wasted: row.wasted,
      expected: row.expected,
      variance,
      variancePercent: percent,
      varianceCost: round(variance * unitCost)
    }
  })
  const weight = (l) => (l.varianceCost === null ? -1 : Math.abs(l.varianceCost))
  lines.sort((a, b) => weight(b) - weight(a)) // lo que más plata mueve, primero

  const compared = lines.filter((l) => l.status !== 'noBase')
  const sum = (list) => round(list.reduce((s, l) => s + Math.abs(l.varianceCost), 0))
  return {
    lines,
    summary: {
      counted: lines.length,
      compared: compared.length,
      noBase: lines.length - compared.length,
      outOfTolerance: compared.filter((l) => l.status !== 'ok').length,
      shortageCost: sum(compared.filter((l) => l.varianceCost < 0)),
      surplusCost: sum(compared.filter((l) => l.varianceCost > 0)),
      unmatchedSales
    }
  }
}

// ── Con base de datos (siempre dentro del contexto de un tenant) ────────────

const earliest = (base) =>
  base.size ? new Date(Math.min(...[...base.values()].map((b) => time(b.at)))) : null

async function loadMovements(branchId, since, until) {
  const range = { $gt: since, $lte: until }
  const [purchases, sales, wastes] = await Promise.all([
    Purchase.find({ branchId, date: range }, 'ingredientId quantity date').lean(),
    Sale.find({ branchId, date: range }, 'recipeId externalCode itemName quantity date').lean(),
    WasteLog.find({ branchId, date: range }, 'ingredientId quantity type date').lean()
  ])
  return { purchases, sales, wastes }
}

async function loadContext(branchId, base, until) {
  const since = earliest(base)
  const [ingredients, recipes, movements] = await Promise.all([
    Ingredient.find().lean(),
    Recipe.find({}, 'nameKey externalCode items').lean(),
    since ? loadMovements(branchId, since, until) : { purchases: [], sales: [], wastes: [] }
  ])
  return {
    ingredientsById: new Map(ingredients.map((i) => [String(i._id), i])),
    recipes,
    movements
  }
}

const loadCounts = (branchId) => StockCount.find({ branchId }).sort({ countedAt: -1 }).lean()

async function ingredientNames(ids) {
  const docs = await Ingredient.find({ _id: { $in: ids } }, 'name baseUnit').lean()
  return new Map(docs.map((i) => [String(i._id), i]))
}

function assertNotFuture(date) {
  if (time(date) > Date.now() + FUTURE_TOLERANCE_MS) {
    throw httpError(422, 'La fecha no puede ser futura')
  }
}

async function assertIngredientsExist(ids) {
  const unique = [...new Set(ids.map(String))]
  if ((await Ingredient.countDocuments({ _id: { $in: unique } })) !== unique.length) {
    throw httpError(422, 'Hay insumos que no existen')
  }
}

export async function createCount({ branchId, warehouse, countedAt, note, lines }, userId) {
  const at = countedAt ?? new Date()
  assertNotFuture(at)
  await assertIngredientsExist(lines.map((l) => l.ingredientId))
  return await StockCount.create({ branchId, warehouse, countedAt: at, note, lines, userId })
}

export async function listCounts(branchId, { limit = 20, skip = 0 } = {}) {
  const [docs, total] = await Promise.all([
    StockCount.find({ branchId }).sort({ countedAt: -1 }).skip(skip).limit(limit).lean(),
    StockCount.countDocuments({ branchId })
  ])
  return {
    items: docs.map((c) => ({
      id: String(c._id),
      countedAt: c.countedAt,
      warehouse: c.warehouse ?? null,
      note: c.note ?? null,
      lines: c.lines.length
    })),
    total
  }
}

/** Desvío de un conteo (por defecto, el último) contra el conteo anterior de cada insumo. */
export async function getVariance(flow, { branchId, countId }) {
  const tolerancePercent = flow.varianceTolerancePercent
  const counts = await loadCounts(branchId)
  const count = countId ? counts.find((c) => String(c._id) === countId) : counts[0]
  if (!count) {
    return countId ? null : { count: null, tolerancePercent, lines: [], summary: null }
  }
  const previous = latestBase(counts, new Date(count.countedAt))
  const ctx = await loadContext(branchId, previous, new Date(count.countedAt))
  return {
    count: {
      id: String(count._id),
      warehouse: count.warehouse ?? null,
      countedAt: count.countedAt,
      note: count.note ?? null
    },
    tolerancePercent,
    ...buildVariance({ count, previous, ...ctx, tolerancePercent })
  }
}

/** Stock teórico de hoy: último conteo de cada insumo + movimientos posteriores. */
export async function getStock(branchId, now = new Date()) {
  const base = latestBase(await loadCounts(branchId))
  if (!base.size) {
    return { items: [], summary: { items: 0, value: 0, negative: 0 }, unmatchedSales: 0 }
  }
  const ctx = await loadContext(branchId, base, now)
  const { rows, unmatchedSales } = computeTheoretical({
    base,
    ...ctx.movements,
    recipes: ctx.recipes,
    ingredientsById: ctx.ingredientsById,
    until: now
  })
  const items = [...rows.values()]
    .map((r) => {
      const ing = ctx.ingredientsById.get(r.ingredientId)
      const unitCost = ing?.unitCost ?? 0
      return {
        ...r,
        name: ing?.name ?? 'Insumo eliminado',
        baseUnit: ing?.baseUnit ?? null,
        unitCost,
        value: round(r.expected * unitCost)
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  return {
    items,
    summary: {
      items: items.length,
      value: round(items.reduce((s, i) => s + Math.max(i.value, 0), 0)),
      negative: items.filter((i) => i.expected < 0).length
    },
    unmatchedSales
  }
}

export async function createWaste(
  { branchId, shift, warehouse, date, ingredientId, quantity, type, note },
  userId
) {
  const at = date ?? new Date()
  assertNotFuture(at)
  const ingredient = await Ingredient.findById(ingredientId).lean()
  if (!ingredient) throw httpError(422, 'El insumo no existe')
  return await WasteLog.create({
    branchId,
    shift,
    warehouse,
    date: at,
    ingredientId,
    baseUnit: ingredient.baseUnit,
    quantity,
    type,
    unitCost: ingredient.unitCost,
    cost: round(quantity * ingredient.unitCost),
    note,
    userId
  })
}

/** Mermas y despostes del período, con el reporte en pesos. */
export async function listWaste(flow, { branchId, type, from, to, limit = 100, skip = 0 }) {
  const base = { branchId, date: { $gte: from, $lte: to } }
  const filter = type ? { ...base, type } : base
  const [items, total, byType, top, heavy] = await Promise.all([
    WasteLog.find(filter).sort({ date: -1 }).skip(skip).limit(limit).lean(),
    WasteLog.countDocuments(filter),
    WasteLog.aggregate([
      { $match: base },
      { $group: { _id: '$type', cost: { $sum: '$cost' }, count: { $sum: 1 } } },
      { $sort: { cost: -1 } }
    ]),
    WasteLog.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$ingredientId',
          cost: { $sum: '$cost' },
          quantity: { $sum: '$quantity' }
        }
      },
      { $sort: { cost: -1 } },
      { $limit: 5 }
    ]),
    // Días (hora de Argentina) en que las mermas pasaron el límite en kg (rules.flow.wasteAlertKg)
    WasteLog.aggregate([
      { $match: { ...base, type: { $ne: TRIM_TYPE }, baseUnit: 'g' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: AR_TZ } },
          grams: { $sum: '$quantity' }
        }
      },
      { $match: { grams: { $gt: flow.wasteAlertKg * 1000 } } },
      { $sort: { _id: -1 } }
    ])
  ])
  const names = await ingredientNames([
    ...new Set([...items.map((i) => i.ingredientId), ...top.map((t) => t._id)].map(String))
  ])
  const nameOf = (id) => names.get(String(id))?.name ?? 'Insumo eliminado'
  const costOf = (types) =>
    round(byType.filter((b) => types(b._id)).reduce((s, b) => s + b.cost, 0))

  return {
    items: items.map((w) => ({
      id: String(w._id),
      date: w.date,
      type: w.type,
      shift: w.shift ?? null,
      warehouse: w.warehouse ?? null,
      ingredientId: String(w.ingredientId),
      name: nameOf(w.ingredientId),
      baseUnit: w.baseUnit,
      quantity: w.quantity,
      unitCost: w.unitCost,
      cost: w.cost,
      note: w.note ?? null
    })),
    total,
    summary: {
      from,
      to,
      mermaCost: costOf((t) => t !== TRIM_TYPE),
      desposteCost: costOf((t) => t === TRIM_TYPE),
      byType: byType.map((b) => ({ type: b._id, cost: round(b.cost), count: b.count })),
      topIngredients: top.map((t) => ({
        ingredientId: String(t._id),
        name: nameOf(t._id),
        baseUnit: names.get(String(t._id))?.baseUnit ?? null,
        quantity: t.quantity,
        cost: round(t.cost)
      })),
      limitKg: flow.wasteAlertKg,
      heavyDays: heavy.map((h) => ({ day: h._id, kg: round(h.grams / 1000) }))
    }
  }
}

// ── Resumen general ─────────────────────────────────────────────────────────

const DASHBOARD_WASTE_DAYS = 30

/** Lo que publica Flow para el resumen general (de una sucursal). */
export async function getDashboard(flow, { branchId, now = new Date() }) {
  const from = new Date(now.getTime() - DASHBOARD_WASTE_DAYS * 24 * 60 * 60 * 1000)
  const [variance, waste] = await Promise.all([
    getVariance(flow, { branchId }),
    listWaste(flow, { branchId, from, to: now, limit: 1 })
  ])
  const s = variance.summary
  return {
    hasCount: Boolean(variance.count),
    countedAt: variance.count?.countedAt ?? null,
    tolerancePercent: variance.tolerancePercent,
    shortageCost: s?.shortageCost ?? null,
    surplusCost: s?.surplusCost ?? null,
    outOfTolerance: s?.outOfTolerance ?? null,
    shortages: variance.lines
      .filter((l) => l.status === 'shortage')
      .slice(0, 3) // las líneas ya vienen ordenadas por lo que más plata mueve
      .map((l) => ({
        ingredientId: l.ingredientId,
        name: l.name,
        baseUnit: l.baseUnit,
        expected: l.expected,
        counted: l.counted,
        variance: l.variance,
        variancePercent: l.variancePercent,
        varianceCost: l.varianceCost
      })),
    waste: {
      days: DASHBOARD_WASTE_DAYS,
      mermaCost: waste.summary.mermaCost,
      desposteCost: waste.summary.desposteCost,
      heavyDays: waste.summary.heavyDays.length,
      limitKg: waste.summary.limitKg
    }
  }
}