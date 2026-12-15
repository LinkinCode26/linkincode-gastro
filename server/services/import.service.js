// Importación: archivo -> normalización -> validación -> vista previa -> confirmación -> evento.
// La vista previa y la confirmación comparten buildPlan(); el mismo archivo no se confirma dos veces.
import { hashContent, normalizeRows, parseCsv, resolveColumns } from '../importers/genericCsv.js'
import Ingredient, { toNameKey } from '../models/Ingredient.js'
import Recipe from '../models/Recipe.js'
import Purchase from '../models/Purchase.js'
import Sale from '../models/Sale.js'
import PriceSnapshot from '../models/PriceSnapshot.js'
import ImportBatch from '../models/ImportBatch.js'
import AuditLog from '../models/AuditLog.js'
import { EVENTS, emit } from '../core/eventBus.js'

const MAX_ERRORS_SHOWN = 100

export class ImportError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function resolveBranch(rawBranch, fallbackId, branches) {
  const wanted = rawBranch ?? fallbackId
  if (!wanted) return branches.length === 1 ? branches[0].id : null
  const k = toNameKey(wanted)
  return branches.find((b) => toNameKey(b.id) === k || toNameKey(b.name) === k)?.id ?? null
}

/** Arma el plan de importación sin escribir nada (salvo lecturas). */
export async function buildPlan(type, { content, branchId }, config) {
  const { headers, rows } = parseCsv(content)
  const mapping = config.pos.columnMappings[type]
  const { columns, missing } = resolveColumns(type, headers, mapping)
  if (missing.length) {
    return { headers, columns, missing, errors: [], valid: [], totalRows: rows.length, stats: {} }
  }
  const { valid, errors } = normalizeRows(type, rows, columns, config.pos.localeFormat)
  const fail = (row, field, message) => errors.push({ row, field, message })
  const stats = {}
  const plan = { rows: [] }

  const names = [
    ...new Set(valid.map((r) => toNameKey(r.name ?? r.ingredient ?? r.itemName ?? '')))
  ]
  if (type === 'purchases' || type === 'recipes') {
    const ingredients = await Ingredient.find({ nameKey: { $in: names } }).lean()
    const byKey = new Map(ingredients.map((i) => [i.nameKey, i]))
    const planned = new Map() // insumos nuevos de este archivo
    for (const r of valid) {
      const key = toNameKey(r.name ?? r.ingredient)
      const known = byKey.get(key) ?? planned.get(key)
      if (known && r.baseUnit && r.baseUnit !== known.baseUnit) {
        fail(
          r.row,
          'unit',
          `Unidad incompatible: "${known.name ?? r.name}" se maneja en ${known.baseUnit}`
        )
        r.invalid = true
      } else if (!known && type === 'recipes') {
        fail(
          r.row,
          'ingredient',
          `El insumo "${r.ingredient}" no existe: cargalo o importá primero las compras`
        )
        r.invalid = true
      } else if (!known) {
        if (!r.baseUnit) {
          fail(r.row, 'unit', `Falta la unidad de "${r.name}" (es un insumo nuevo)`)
          r.invalid = true
        } else {
          planned.set(key, { name: r.name, nameKey: key, baseUnit: r.baseUnit })
        }
      }
      r.key = key
      r.existing = byKey.get(key) ?? null
    }
    plan.newIngredients = [...planned.values()]
    stats.newIngredients = planned.size
  }

  if (type === 'purchases' || type === 'sales') {
    for (const r of valid) {
      r.branchId = resolveBranch(r.branch, branchId, config.branches)
      if (!r.branchId) {
        fail(r.row, 'branch', 'Sucursal desconocida: indicá una sucursal válida')
        r.invalid = true
      }
    }
  }

  if (type === 'sales') {
    const recipes = await Recipe.find({}, 'nameKey externalCode').lean()
    const byCode = new Map(
      recipes.filter((x) => x.externalCode).map((x) => [x.externalCode, x._id])
    )
    const byName = new Map(recipes.map((x) => [x.nameKey, x._id]))
    let unmatched = 0
    for (const r of valid) {
      r.recipeId = (r.code && byCode.get(r.code)) || byName.get(toNameKey(r.itemName)) || null
      if (!r.recipeId) unmatched++
    }
    stats.unmatchedSales = unmatched
  }

  plan.rows = valid.filter((r) => !r.invalid)
  return {
    headers,
    columns,
    missing,
    errors,
    valid: plan.rows,
    plan,
    totalRows: rows.length,
    stats
  }
}

export async function previewImport(type, input, config) {
  const fileHash = hashContent(input.content)
  const built = await buildPlan(type, input, config)
  const alreadyImported = !!(await ImportBatch.exists({ type, fileHash }))
  const errors = [...built.errors].sort((a, b) => a.row - b.row)
  return {
    type,
    fileName: input.fileName ?? null,
    fileHash,
    alreadyImported,
    headers: built.headers,
    columns: built.columns,
    missingColumns: built.missing,
    totalRows: built.totalRows,
    validRows: built.valid.length,
    errorCount: errors.length,
    errors: errors.slice(0, MAX_ERRORS_SHOWN),
    stats: built.stats,
    sample: built.valid.slice(0, 10)
  }
}

export async function confirmImport(type, input, config, userId) {
  const fileHash = hashContent(input.content)
  const built = await buildPlan(type, input, config)
  if (built.missing.length)
    throw new ImportError(422, 'MISSING_COLUMNS', `Faltan columnas: ${built.missing.join(', ')}`)
  if (built.errors.length && !input.skipInvalid) {
    throw new ImportError(
      422,
      'HAS_ERRORS',
      'El archivo tiene filas con errores: corregilas o confirmá omitiéndolas'
    )
  }
  if (!built.valid.length) throw new ImportError(422, 'EMPTY', 'No hay filas válidas para importar')

  let batch
  try {
    batch = await ImportBatch.create({
      type,
      fileHash,
      fileName: input.fileName,
      rows: built.valid.length,
      branchId: input.branchId,
      userId
    })
  } catch (err) {
    if (err?.code === 11000)
      throw new ImportError(409, 'ALREADY_IMPORTED', 'Este archivo ya se importó')
    throw err
  }

  try {
    const result = await applyPlan(type, built, batch._id)
    await AuditLog.create({
      userId,
      action: `import.${type}`,
      entity: 'ImportBatch',
      entityId: String(batch._id),
      meta: { rows: built.valid.length, skipped: built.errors.length }
    })
    await emit(EVENTS[`${type.toUpperCase()}_IMPORTED`], { batchId: String(batch._id), ...result })
    return {
      batchId: String(batch._id),
      imported: built.valid.length,
      skipped: built.errors.length,
      ...result
    }
  } catch (err) {
    await ImportBatch.deleteOne({ _id: batch._id }) // permite reintentar el mismo archivo
    throw err
  }
}

async function applyPlan(type, built, batchId) {
  const { valid, plan } = built

  if (type === 'recipes') {
    const keys = [...new Set(valid.map((r) => r.key))]
    const ingredients = await Ingredient.find({ nameKey: { $in: keys } }, '_id nameKey').lean()
    const idOf = new Map(ingredients.map((i) => [i.nameKey, i._id]))
    const groups = new Map()
    for (const r of valid) {
      const k = toNameKey(r.recipe)
      if (!groups.has(k)) groups.set(k, { name: r.recipe, code: r.code, price: r.price, items: [] })
      const g = groups.get(k)
      g.price ??= r.price
      g.items.push({ ingredientId: idOf.get(r.key), quantity: r.quantity })
    }
    await Recipe.bulkWrite(
      [...groups].map(([nameKey, g]) => ({
        updateOne: {
          filter: { nameKey },
          update: {
            $set: {
              name: g.name,
              nameKey,
              items: g.items,
              ...(g.code ? { externalCode: g.code } : {}),
              ...(g.price != null ? { salePrice: g.price } : {})
            }
          },
          upsert: true
        }
      }))
    )
    return { recipes: groups.size }
  }

  if (type === 'sales') {
    await Sale.insertMany(
      valid.map((r) => ({
        branchId: r.branchId,
        shift: r.shift,
        date: r.date,
        itemName: r.itemName,
        externalCode: r.code,
        recipeId: r.recipeId,
        quantity: r.quantity,
        unitPrice: r.unitPrice,
        total: r.total,
        importBatchId: batchId
      }))
    )
    return { sales: valid.length }
  }

  // purchases
  if (plan.newIngredients.length) {
    await Ingredient.insertMany(
      plan.newIngredients.map((i) => ({ ...i, unitCost: 0 })),
      { ordered: false }
    )
  }
  const ingredients = await Ingredient.find({
    nameKey: { $in: [...new Set(valid.map((r) => r.key))] }
  }).lean()
  const byKey = new Map(ingredients.map((i) => [i.nameKey, i]))
  await Purchase.insertMany(
    valid.map((r) => ({
      branchId: r.branchId,
      date: r.date,
      supplier: r.supplier,
      ingredientId: byKey.get(r.key)._id,
      quantity: r.quantity,
      unitCost: r.unitCost,
      total: r.total,
      importBatchId: batchId
    }))
  )

  // Costo vigente = compra más reciente. Cada cambio queda en el historial inmutable.
  const latest = new Map()
  for (const r of valid) {
    const cur = latest.get(r.key)
    if (!cur || r.date >= cur.date) latest.set(r.key, r)
  }
  const changed = []
  for (const [key, r] of latest) {
    const ing = byKey.get(key)
    const isNewer = !ing.costUpdatedAt || r.date >= ing.costUpdatedAt
    if (isNewer && ing.unitCost !== r.unitCost) {
      await Ingredient.updateOne(
        { _id: ing._id },
        { $set: { unitCost: r.unitCost, costUpdatedAt: r.date } }
      )
      await PriceSnapshot.create({
        ingredientId: ing._id,
        unitCost: r.unitCost,
        effectiveAt: r.date,
        source: 'import',
        importBatchId: batchId
      })
      changed.push(String(ing._id))
    }
  }
  return {
    purchases: valid.length,
    newIngredients: plan.newIngredients.length,
    priceChanges: changed.length,
    changedIngredientIds: changed
  }
}
