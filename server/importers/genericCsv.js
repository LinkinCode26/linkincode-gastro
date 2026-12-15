// Importador principal: archivo -> normalización -> validación (funciones puras, sin base de datos).
// El mapeo de columnas se persiste por tenant en config.pos.columnMappings[tipo] como
// { campoInterno: 'Nombre de columna en el CSV' }; si falta, se prueban nombres habituales.
import crypto from 'node:crypto'
import Papa from 'papaparse'

export const IMPORT_TYPES = ['purchases', 'sales', 'recipes']

export const FIELD_ALIASES = {
  purchases: {
    date: ['fecha', 'date', 'fecha compra'],
    branch: ['sucursal', 'local', 'branch'],
    supplier: ['proveedor', 'supplier'],
    ingredient: ['insumo', 'producto', 'articulo', 'item', 'descripcion', 'ingrediente'],
    quantity: ['cantidad', 'cant', 'qty'],
    unit: ['unidad', 'um', 'unidad de medida', 'unit'],
    unitCost: ['costo unitario', 'precio unitario', 'costo', 'precio', 'p unitario'],
    total: ['total', 'importe', 'subtotal']
  },
  sales: {
    date: ['fecha', 'date', 'fecha venta'],
    branch: ['sucursal', 'local', 'branch'],
    shift: ['turno', 'shift'],
    item: ['plato', 'producto', 'articulo', 'item', 'descripcion'],
    code: ['codigo', 'cod', 'sku', 'id producto'],
    quantity: ['cantidad', 'cant', 'qty'],
    unitPrice: ['precio unitario', 'precio', 'p unitario'],
    total: ['total', 'importe', 'subtotal']
  },
  recipes: {
    recipe: ['plato', 'receta', 'producto'],
    code: ['codigo', 'cod', 'sku'],
    price: ['precio venta', 'precio de venta', 'precio'],
    ingredient: ['insumo', 'ingrediente', 'articulo'],
    quantity: ['cantidad', 'cant', 'qty'],
    unit: ['unidad', 'um', 'unidad de medida']
  }
}

export const REQUIRED_FIELDS = {
  purchases: ['date', 'ingredient', 'quantity'],
  sales: ['date', 'item', 'quantity'],
  recipes: ['recipe', 'ingredient', 'quantity']
}

export const normalizeHeader = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Hash estable del contenido (ignora BOM y tipo de salto de línea). */
export function hashContent(content) {
  const clean = String(content)
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
  return crypto.createHash('sha256').update(clean).digest('hex')
}

export function parseCsv(content) {
  const text = String(content).replace(/^\uFEFF/, '')
  const res = Papa.parse(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim()
  })
  return { headers: res.meta.fields ?? [], rows: res.data }
}

/** Decide qué columna del CSV alimenta cada campo interno. */
export function resolveColumns(type, headers, mapping = {}) {
  const byNorm = new Map(headers.map((h) => [normalizeHeader(h), h]))
  const columns = {}
  for (const [field, aliases] of Object.entries(FIELD_ALIASES[type])) {
    const wanted = mapping[field] ? [mapping[field]] : aliases
    const hit = wanted.map(normalizeHeader).find((n) => byNorm.has(n))
    columns[field] = hit ? byNorm.get(hit) : undefined
  }
  const missing = REQUIRED_FIELDS[type].filter((f) => !columns[f])
  return { columns, missing }
}

export function parseNumber(raw, { decimalSeparator = ',', thousandsSeparator = '.' } = {}) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return NaN
  let s = String(raw)
    .trim()
    .replace(/[^\d.,-]/g, '')
  if (thousandsSeparator) s = s.split(thousandsSeparator).join('')
  if (decimalSeparator !== '.') s = s.replace(decimalSeparator, '.')
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN
}

// Las fechas de la caja se interpretan como hora de Argentina (UTC-3, sin horario de verano).
const AR_OFFSET_HOURS = 3

export function parseDate(raw) {
  const s = String(raw ?? '').trim()
  let m = s.match(
    /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  )
  let y, mo, d, h, mi, se
  if (m) {
    ;[, d, mo, y, h, mi, se] = m
  } else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) {
    ;[, y, mo, d, h, mi, se] = m
  } else {
    return null
  }
  y = Number(y.length === 2 ? `20${y}` : y)
  mo = Number(mo)
  d = Number(d)
  const date = new Date(
    Date.UTC(y, mo - 1, d, Number(h ?? 0) + AR_OFFSET_HOURS, Number(mi ?? 0), Number(se ?? 0))
  )
  const check = new Date(Date.UTC(y, mo - 1, d))
  const valid =
    check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1 && check.getUTCDate() === d
  return valid ? date : null
}

const UNITS = {
  kg: ['g', 1000],
  kilo: ['g', 1000],
  kilos: ['g', 1000],
  kgs: ['g', 1000],
  g: ['g', 1],
  gr: ['g', 1],
  grs: ['g', 1],
  gramo: ['g', 1],
  gramos: ['g', 1],
  mg: ['g', 0.001],
  l: ['ml', 1000],
  lt: ['ml', 1000],
  lts: ['ml', 1000],
  litro: ['ml', 1000],
  litros: ['ml', 1000],
  ml: ['ml', 1],
  cc: ['ml', 1],
  u: ['u', 1],
  un: ['u', 1],
  uni: ['u', 1],
  unid: ['u', 1],
  unidad: ['u', 1],
  unidades: ['u', 1],
  doc: ['u', 12],
  docena: ['u', 12]
}

/** "kg" -> { unit: 'g', factor: 1000 }. Devuelve null si no se reconoce. */
export function normalizeUnit(raw) {
  const hit = UNITS[normalizeHeader(raw).replace(/\./g, '')]
  return hit ? { unit: hit[0], factor: hit[1] } : null
}

const cell = (row, columns, field) =>
  columns[field] ? String(row[columns[field]] ?? '').trim() : ''

function readUnit(row, columns) {
  const raw = cell(row, columns, 'unit')
  if (!raw) return { ok: true, unit: null, factor: 1 }
  const u = normalizeUnit(raw)
  return u ? { ok: true, unit: u.unit, factor: u.factor } : { ok: false, raw }
}

/**
 * Convierte filas del CSV en filas normalizadas (cantidades y costos en unidad base g/ml/u).
 * @returns {{ valid: object[], errors: {row:number, field:string, message:string}[] }}
 */
export function normalizeRows(type, rows, columns, fmt) {
  const valid = []
  const errors = []
  rows.forEach((raw, i) => {
    const row = i + 2 // la fila 1 es el encabezado
    const fail = (field, message) => errors.push({ row, field, message })
    const num = (field) => parseNumber(cell(raw, columns, field), fmt)

    if (type !== 'recipes') {
      if (!parseDate(cell(raw, columns, 'date')))
        return fail('date', 'Fecha inválida (usá dd/mm/aaaa)')
    }
    const unit = readUnit(raw, columns)
    if (!unit.ok) return fail('unit', `Unidad desconocida: "${unit.raw}"`)
    const qty = num('quantity')
    if (Number.isNaN(qty) || qty < 0 || (type !== 'sales' && qty === 0))
      return fail('quantity', 'Cantidad inválida')

    if (type === 'purchases') {
      const name = cell(raw, columns, 'ingredient')
      if (!name) return fail('ingredient', 'Falta el insumo')
      let unitCost = num('unitCost')
      let total = num('total')
      if (Number.isNaN(unitCost) && Number.isNaN(total))
        return fail('unitCost', 'Falta el costo unitario o el total')
      if (Number.isNaN(unitCost)) unitCost = total / qty
      if (Number.isNaN(total)) total = unitCost * qty
      if (unitCost < 0 || total < 0) return fail('unitCost', 'El costo no puede ser negativo')
      valid.push({
        row,
        date: parseDate(cell(raw, columns, 'date')),
        branch: cell(raw, columns, 'branch') || null,
        supplier: cell(raw, columns, 'supplier') || null,
        name,
        baseUnit: unit.unit,
        quantity: qty * unit.factor,
        unitCost: unitCost / unit.factor,
        total
      })
    } else if (type === 'sales') {
      const itemName = cell(raw, columns, 'item')
      if (!itemName) return fail('item', 'Falta el plato')
      let unitPrice = num('unitPrice')
      let total = num('total')
      if (Number.isNaN(unitPrice) && Number.isNaN(total))
        return fail('unitPrice', 'Falta el precio o el total')
      if (Number.isNaN(unitPrice)) unitPrice = qty ? total / qty : 0
      if (Number.isNaN(total)) total = unitPrice * qty
      valid.push({
        row,
        date: parseDate(cell(raw, columns, 'date')),
        branch: cell(raw, columns, 'branch') || null,
        shift: cell(raw, columns, 'shift') || null,
        itemName,
        code: cell(raw, columns, 'code') || null,
        quantity: qty,
        unitPrice,
        total
      })
    } else {
      const recipe = cell(raw, columns, 'recipe')
      const ingredient = cell(raw, columns, 'ingredient')
      if (!recipe) return fail('recipe', 'Falta el plato')
      if (!ingredient) return fail('ingredient', 'Falta el insumo')
      const price = columns.price ? num('price') : NaN
      valid.push({
        row,
        recipe,
        code: cell(raw, columns, 'code') || null,
        price: Number.isNaN(price) ? null : price,
        ingredient,
        baseUnit: unit.unit,
        quantity: qty * unit.factor
      })
    }
  })
  return { valid, errors }
}
