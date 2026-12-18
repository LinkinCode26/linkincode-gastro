// Lógica de negocio: margin (GastroMargin). Costo por plato, estados, historial, simulador, alertas y KPIs.
// Las funciones puras no tocan la base (se testean sin MongoDB). Las async leen el catálogo del
// tenant activo: el aislamiento lo aplica tenantPlugin, así que corren dentro de su contexto.
import Ingredient, { toNameKey } from '../models/Ingredient.js'
import Recipe from '../models/Recipe.js'
import PriceSnapshot from '../models/PriceSnapshot.js'

const DAY_MS = 24 * 60 * 60 * 1000

const round = (n, digits = 2) =>
  n === null || n === undefined || Number.isNaN(n)
    ? null
    : Math.round(n * 10 ** digits) / 10 ** digits

const httpError = (status, message) => Object.assign(new Error(message), { status })

// ── Funciones puras ─────────────────────────────────────────────────────────

/** Estado según el food cost %: primera banda con upTo >= foodCost (rules.margin.statusBands). */
export function statusFor(foodCost, bands) {
  if (foodCost === null || foodCost === undefined) return null
  const sorted = [...bands].sort((a, b) => a.upTo - b.upTo)
  const band = sorted.find((b) => foodCost <= b.upTo) ?? sorted.at(-1)
  return band?.status ?? null
}

/**
 * Costo de un plato (ROADMAP §9): cantidad bruta = neta / rendimiento; costo = Σ bruta × costo unitario.
 * Food cost % = costo / precio × 100; margen % = 100 − food cost %.
 * Si falta el costo de algún insumo o el precio, no hay estado ni margen (issue lo explica).
 * `costs` (Map ingredientId -> costo unitario) pisa el costo vigente: lo usa el simulador.
 */
export function evaluateDish(recipe, ingredientsById, margin, { costs, withLines = false } = {}) {
  const lines = (recipe.items ?? []).map((item) => {
    const id = String(item.ingredientId)
    const ing = ingredientsById.get(id)
    const unitCost = costs?.has(id) ? costs.get(id) : (ing?.unitCost ?? 0)
    const grossQuantity = item.quantity / (ing?.yield || 1)
    return {
      ingredientId: id,
      name: ing?.name ?? 'Insumo eliminado',
      baseUnit: ing?.baseUnit ?? null,
      quantity: item.quantity,
      yield: ing?.yield ?? 1,
      grossQuantity,
      unitCost,
      cost: grossQuantity * unitCost,
      missingCost: !ing || !(unitCost > 0)
    }
  })
  const cost = lines.reduce((sum, l) => sum + l.cost, 0)
  const price = recipe.salePrice > 0 ? recipe.salePrice : 0
  const issue =
    !lines.length || lines.some((l) => l.missingCost) ? 'missingCost' : price === 0 ? 'noPrice' : null
  const foodCost = issue ? null : (cost / price) * 100
  const marginPct = foodCost === null ? null : 100 - foodCost

  const dish = {
    id: String(recipe._id),
    name: recipe.name,
    category: recipe.category ?? null,
    externalCode: recipe.externalCode ?? null,
    salePrice: price,
    cost: round(cost),
    foodCost: round(foodCost),
    margin: round(marginPct),
    status: issue ? null : statusFor(foodCost, margin.statusBands),
    issue,
    belowTarget: !issue && marginPct < margin.targetMargin // se decide antes de redondear
  }
  if (withLines) {
    dish.lines = lines.map((l) => ({
      ...l,
      grossQuantity: round(l.grossQuantity, 3),
      unitCost: round(l.unitCost, 4),
      cost: round(l.cost),
      share: cost > 0 ? round((l.cost / cost) * 100, 1) : null
    }))
  }
  return dish
}

const nullsLast = (get, dir) => (a, b) => {
  const x = get(a)
  const y = get(b)
  if (x == null && y == null) return 0
  if (x == null) return 1
  if (y == null) return -1
  return (x - y) * dir
}

const SORTERS = {
  margin: nullsLast((d) => d.margin, 1), // peores primero
  marginDesc: nullsLast((d) => d.margin, -1),
  cost: nullsLast((d) => d.cost, -1),
  name: (a, b) => a.name.localeCompare(b.name, 'es')
}

/**
 * Subas de precio: `baselines` = último costo anterior a la ventana ([{ingredientId, unitCost}]),
 * `recent` = snapshots dentro de la ventana, ordenados por fecha ascendente.
 * Sin baseline previo, el primer snapshot de la ventana hace de base.
 */
export function detectPriceIncreases(baselines, recent, percent) {
  const before = new Map(baselines.map((b) => [String(b.ingredientId), b.unitCost]))
  const latest = new Map()
  for (const s of recent) {
    const id = String(s.ingredientId)
    if (!before.has(id)) before.set(id, s.unitCost)
    latest.set(id, s.unitCost)
  }
  const rises = []
  for (const [id, to] of latest) {
    const from = before.get(id)
    if (!(from > 0)) continue
    const variation = ((to - from) / from) * 100
    if (variation > 0 && variation >= percent) {
      rises.push({ ingredientId: id, from, to, percent: round(variation) })
    }
  }
  return rises.sort((a, b) => b.percent - a.percent)
}

/**
 * Evolución del costo de un plato: un punto por fecha en que cambió el precio de algún insumo,
 * usando el último costo conocido de cada uno. Hasta que todos tengan precio no hay punto.
 * El food cost del punto usa el precio de venta actual. `snapshots` va ordenado ascendente.
 */
export function buildDishHistory(recipe, ingredientsById, snapshots, maxPoints = 60) {
  const items = recipe.items ?? []
  const ids = [...new Set(items.map((i) => String(i.ingredientId)))]
  const price = recipe.salePrice > 0 ? recipe.salePrice : 0
  const current = new Map()
  const points = []
  let i = 0
  while (i < snapshots.length) {
    const at = new Date(snapshots[i].effectiveAt).getTime()
    while (i < snapshots.length && new Date(snapshots[i].effectiveAt).getTime() === at) {
      current.set(String(snapshots[i].ingredientId), snapshots[i].unitCost)
      i++
    }
    if (!ids.length || !ids.every((id) => current.has(id))) continue
    const cost = items.reduce((sum, it) => {
      const id = String(it.ingredientId)
      return sum + (it.quantity / (ingredientsById.get(id)?.yield || 1)) * current.get(id)
    }, 0)
    points.push({
      at: new Date(at).toISOString(),
      cost: round(cost),
      foodCost: price ? round((cost / price) * 100) : null
    })
  }
  return points.slice(-maxPoints)
}

const pick = ({ cost, foodCost, margin, status, issue, belowTarget }) => ({
  cost,
  foodCost,
  margin,
  status,
  issue,
  belowTarget
})

/**
 * Simulador: cambia el costo de uno o más insumos (por % o por costo nuevo) y compara cada plato
 * que los usa antes y después. Los platos sin costo completo o sin precio no se comparan (skipped).
 * @param {{ingredientId:string, percent?:number, unitCost?:number}[]} changes
 */
export function simulateChanges(recipes, ingredientsById, margin, changes) {
  const overrides = new Map()
  for (const c of changes) {
    const ing = ingredientsById.get(c.ingredientId)
    if (!ing) throw httpError(422, 'Hay insumos que no existen')
    overrides.set(c.ingredientId, c.unitCost ?? ing.unitCost * (1 + c.percent / 100))
  }
  const applied = [...overrides].map(([id, to]) => {
    const ing = ingredientsById.get(id)
    return {
      ingredientId: id,
      name: ing.name,
      from: ing.unitCost,
      to,
      percent: ing.unitCost > 0 ? round(((to - ing.unitCost) / ing.unitCost) * 100) : null
    }
  })

  const items = []
  let skipped = 0
  for (const recipe of recipes) {
    if (!(recipe.items ?? []).some((i) => overrides.has(String(i.ingredientId)))) continue
    const before = evaluateDish(recipe, ingredientsById, margin)
    if (before.issue) {
      skipped++
      continue
    }
    const after = evaluateDish(recipe, ingredientsById, margin, { costs: overrides })
    items.push({
      id: before.id,
      name: before.name,
      salePrice: before.salePrice,
      before: pick(before),
      after: pick(after),
      costDelta: round(after.cost - before.cost),
      marginDelta: after.margin === null ? null : round(after.margin - before.margin),
      crossedTarget: !before.belowTarget && after.belowTarget,
      statusChanged: before.status !== after.status
    })
  }
  items.sort((a, b) => (a.marginDelta ?? 0) - (b.marginDelta ?? 0)) // el más golpeado primero

  const deltas = items.map((i) => i.marginDelta).filter((d) => d !== null)
  return {
    applied,
    items,
    summary: {
      affected: items.length,
      skipped,
      newBelowTarget: items.filter((i) => i.crossedTarget).length,
      avgMarginDelta: deltas.length ? round(deltas.reduce((s, d) => s + d, 0) / deltas.length) : null
    }
  }
}

/** KPIs del tablero (hasta 4) y cantidad de platos por estado. */
export function buildSummary(dishes, margin, priceIncreases) {
  const evaluable = dishes.filter((d) => d.status !== null)
  const byStatus = { healthy: 0, tight: 0, review: 0, critical: 0, incomplete: 0 }
  for (const d of dishes) byStatus[d.status ?? 'incomplete']++
  return {
    targetMargin: margin.targetMargin,
    totalDishes: dishes.length,
    kpis: {
      avgMargin: evaluable.length
        ? round(evaluable.reduce((s, d) => s + d.margin, 0) / evaluable.length)
        : null,
      belowTarget: dishes.filter((d) => d.belowTarget).length,
      incomplete: byStatus.incomplete,
      priceIncreases: priceIncreases.length
    },
    byStatus
  }
}

const withVariation = (snaps) =>
  snaps.map((s, i) => {
    const prev = snaps[i - 1]?.unitCost
    return {
      at: s.effectiveAt,
      unitCost: s.unitCost,
      source: s.source,
      variation: prev > 0 ? round(((s.unitCost - prev) / prev) * 100) : null
    }
  })

// ── Con base de datos (siempre dentro del contexto de un tenant) ────────────

async function loadCatalog() {
  const [recipes, ingredients] = await Promise.all([
    Recipe.find({ active: true }).lean(),
    Ingredient.find().lean()
  ])
  return { recipes, ingredientsById: new Map(ingredients.map((i) => [String(i._id), i])) }
}

async function loadRecipe(id) {
  const recipe = await Recipe.findById(id).lean()
  if (!recipe) return null
  const ids = [...new Set((recipe.items ?? []).map((i) => i.ingredientId))]
  const ingredients = await Ingredient.find({ _id: { $in: ids } }).lean()
  return { recipe, ingredientsById: new Map(ingredients.map((i) => [String(i._id), i])) }
}

async function findPriceIncreases(margin, recipes, ingredientsById, now) {
  const start = new Date(now.getTime() - margin.priceAlertDays * DAY_MS)
  const [recent, baselines] = await Promise.all([
    PriceSnapshot.find({ effectiveAt: { $gte: start } })
      .sort({ effectiveAt: 1 })
      .lean(),
    PriceSnapshot.aggregate([
      { $match: { effectiveAt: { $lt: start } } },
      { $sort: { effectiveAt: -1 } },
      { $group: { _id: '$ingredientId', unitCost: { $first: '$unitCost' } } }
    ])
  ])
  const rises = detectPriceIncreases(
    baselines.map((b) => ({ ingredientId: b._id, unitCost: b.unitCost })),
    recent,
    margin.priceAlertPercent
  )
  const usage = new Map()
  for (const r of recipes) {
    for (const id of new Set((r.items ?? []).map((i) => String(i.ingredientId)))) {
      usage.set(id, (usage.get(id) ?? 0) + 1)
    }
  }
  return rises.map((r) => ({
    ...r,
    name: ingredientsById.get(r.ingredientId)?.name ?? '—',
    dishes: usage.get(r.ingredientId) ?? 0
  }))
}

async function overview(margin, now = new Date()) {
  const { recipes, ingredientsById } = await loadCatalog()
  const dishes = recipes.map((r) => evaluateDish(r, ingredientsById, margin))
  const priceIncreases = await findPriceIncreases(margin, recipes, ingredientsById, now)
  return { dishes, priceIncreases }
}

export async function listDishes(
  margin,
  { q, status, belowTarget, sort = 'margin', limit = 100, skip = 0 } = {}
) {
  const { recipes, ingredientsById } = await loadCatalog()
  const key = q ? toNameKey(q) : ''
  let dishes = recipes
    .filter((r) => !key || r.nameKey.includes(key))
    .map((r) => evaluateDish(r, ingredientsById, margin))
  if (status === 'incomplete') dishes = dishes.filter((d) => d.status === null)
  else if (status) dishes = dishes.filter((d) => d.status === status)
  if (belowTarget === 'true') dishes = dishes.filter((d) => d.belowTarget)
  dishes.sort(SORTERS[sort] ?? SORTERS.margin)
  return {
    items: dishes.slice(skip, skip + limit),
    total: dishes.length,
    targetMargin: margin.targetMargin
  }
}

export async function getDish(margin, id) {
  const loaded = await loadRecipe(id)
  if (!loaded) return null
  return evaluateDish(loaded.recipe, loaded.ingredientsById, margin, { withLines: true })
}

export async function getDishHistory(id) {
  const loaded = await loadRecipe(id)
  if (!loaded) return null
  const ids = [...new Set((loaded.recipe.items ?? []).map((i) => i.ingredientId))]
  const snapshots = await PriceSnapshot.find({ ingredientId: { $in: ids } })
    .sort({ effectiveAt: 1 })
    .lean()
  return {
    id: String(loaded.recipe._id),
    name: loaded.recipe.name,
    points: buildDishHistory(loaded.recipe, loaded.ingredientsById, snapshots)
  }
}

export async function getIngredientHistory(id, days) {
  const ingredient = await Ingredient.findById(id).lean()
  if (!ingredient) return null
  const filter = { ingredientId: ingredient._id }
  if (days) filter.effectiveAt = { $gte: new Date(Date.now() - days * DAY_MS) }
  const snapshots = await PriceSnapshot.find(filter).sort({ effectiveAt: 1 }).lean()
  return {
    ingredient: {
      id: String(ingredient._id),
      name: ingredient.name,
      baseUnit: ingredient.baseUnit,
      unitCost: ingredient.unitCost
    },
    points: withVariation(snapshots)
  }
}

export async function getSummary(margin) {
  const { dishes, priceIncreases } = await overview(margin)
  return buildSummary(dishes, margin, priceIncreases)
}

export async function buildAlerts(margin, now = new Date()) {
  const { dishes, priceIncreases } = await overview(margin, now)
  const below = dishes.filter((d) => d.belowTarget).sort(SORTERS.margin)
  return {
    targetMargin: margin.targetMargin,
    windowDays: margin.priceAlertDays,
    thresholdPercent: margin.priceAlertPercent,
    belowTargetTotal: below.length,
    belowTarget: below.slice(0, 50),
    priceIncreases
  }
}

export async function runSimulation(margin, changes) {
  const { recipes, ingredientsById } = await loadCatalog()
  return simulateChanges(recipes, ingredientsById, margin, changes)
}

// ── Resumen general ─────────────────────────────────────────────────────────

const TREND_POINTS = 6
const TREND_STEP_DAYS = 30
const SIMULATION_PERCENT = 15

/**
 * Food cost promedio en cada fecha: toma el último costo conocido de cada insumo a esa fecha
 * (`snapshots` ordenados por fecha ascendente) y promedia los platos que ya tienen todos sus
 * precios. Si ningún plato se puede evaluar, el punto queda en null.
 */
export function buildFoodCostTrend(recipes, ingredientsById, snapshots, dates) {
  return dates.map((at) => {
    const cost = new Map()
    for (const s of snapshots) {
      if (new Date(s.effectiveAt) > at) break
      cost.set(String(s.ingredientId), s.unitCost)
    }
    const values = []
    for (const r of recipes) {
      const price = r.salePrice > 0 ? r.salePrice : 0
      const items = r.items ?? []
      if (!price || !items.length) continue
      if (!items.every((it) => cost.get(String(it.ingredientId)) > 0)) continue
      const total = items.reduce((sum, it) => {
        const id = String(it.ingredientId)
        return sum + (it.quantity / (ingredientsById.get(id)?.yield || 1)) * cost.get(id)
      }, 0)
      values.push((total / price) * 100)
    }
    return {
      at: at.toISOString(),
      foodCost: values.length ? round(values.reduce((a, b) => a + b, 0) / values.length) : null
    }
  })
}

/** El insumo que más pesa en el costo de la carta y cuánto subiría el food cost si sube `percent` %. */
export function buildSimulation(recipes, ingredientsById, margin, percent = SIMULATION_PERCENT) {
  const spend = new Map()
  for (const r of recipes) {
    for (const l of evaluateDish(r, ingredientsById, margin, { withLines: true }).lines) {
      spend.set(l.ingredientId, (spend.get(l.ingredientId) ?? 0) + l.cost)
    }
  }
  const [id] = [...spend].sort((a, b) => b[1] - a[1])[0] ?? []
  const ingredient = id ? ingredientsById.get(id) : null
  if (!ingredient || !(ingredient.unitCost > 0)) return null

  const average = (options) => {
    const evaluated = recipes
      .map((r) => evaluateDish(r, ingredientsById, margin, options))
      .filter((d) => d.foodCost !== null)
    return evaluated.length ? evaluated.reduce((s, d) => s + d.foodCost, 0) / evaluated.length : null
  }
  const from = average()
  if (from === null) return null
  const costs = new Map([[id, ingredient.unitCost * (1 + percent / 100)]])
  return {
    ingredientId: id,
    name: ingredient.name,
    percent,
    dishes: recipes.filter((r) => (r.items ?? []).some((i) => String(i.ingredientId) === id)).length,
    from: round(from),
    to: round(average({ costs }))
  }
}

/** Lo que publica Margin para el resumen general. */
export async function getDashboard(margin, now = new Date()) {
  const { recipes, ingredientsById } = await loadCatalog()
  const dishes = recipes.map((r) => evaluateDish(r, ingredientsById, margin))
  const evaluable = dishes.filter((d) => d.status !== null)
  const dates = Array.from(
    { length: TREND_POINTS },
    (_, k) => new Date(now.getTime() - (TREND_POINTS - 1 - k) * TREND_STEP_DAYS * DAY_MS)
  )
  const [snapshots, priceIncreases] = await Promise.all([
    PriceSnapshot.find({ effectiveAt: { $lte: now } }, 'ingredientId unitCost effectiveAt')
      .sort({ effectiveAt: 1 })
      .lean(),
    findPriceIncreases(margin, recipes, ingredientsById, now)
  ])
  const foodCost = evaluable.length
    ? round(evaluable.reduce((s, d) => s + d.foodCost, 0) / evaluable.length)
    : null
  const worst = [...evaluable].sort((a, b) => b.foodCost - a.foodCost)[0] ?? null

  return {
    targetMargin: margin.targetMargin,
    totalDishes: dishes.length,
    evaluated: evaluable.length,
    foodCost,
    margin: foodCost === null ? null : round(100 - foodCost),
    atRisk: evaluable.filter((d) => d.status === 'review' || d.status === 'critical').length,
    worst: worst && { id: worst.id, name: worst.name, foodCost: worst.foodCost, status: worst.status },
    trend: buildFoodCostTrend(recipes, ingredientsById, snapshots, dates),
    dishes: [...dishes].sort(SORTERS.margin).slice(0, 6), // peores primero
    priceIncreases: priceIncreases.slice(0, 4),
    simulation: buildSimulation(recipes, ingredientsById, margin)
  }
}