export const TYPES = ['purchases', 'recipes', 'sales']
export const MAX_BYTES = 4 * 1024 * 1024 // el servidor acepta hasta 5 MB de JSON en /api/import
export const AR_TZ = 'America/Argentina/Buenos_Aires'
export const needsBranch = (type) => type !== 'recipes'

export const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

// El decodificador respeta la codificación configurada para la caja del tenant (utf-8 o windows-1252).
export async function readText(file, encoding) {
  return new TextDecoder(encoding || 'utf-8').decode(await file.arrayBuffer())
}

export function templateFor(type, decimalSeparator) {
  const n = (v) => String(v).replace('.', decimalSeparator)
  const today = new Date().toLocaleDateString('es-AR', { timeZone: AR_TZ })
  const rows = {
    purchases: [
      'fecha;proveedor;insumo;cantidad;unidad;costo unitario',
      `${today};Carnes SA;Bife;2;kg;${n(12500.5)}`
    ],
    recipes: [
      'plato;precio venta;insumo;cantidad;unidad',
      `Bife con tomate;${n(9000)};Bife;250;g`,
      `Bife con tomate;${n(9000)};Tomate;100;g`
    ],
    sales: ['fecha;plato;cantidad;precio unitario', `${today};Bife con tomate;2;${n(9000)}`]
  }
  return rows[type].join('\n')
}

export function downloadTemplate(type, decimalSeparator) {
  // El BOM hace que Excel abra el archivo en UTF-8; el servidor lo ignora al leer.
  const blob = new Blob(['\uFEFF' + templateFor(type, decimalSeparator)], {
    type: 'text/csv;charset=utf-8'
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `modelo-${type}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function sampleColumns(type, t, fmt, date) {
  const row = { key: 'row', header: t('planilla.col.row') }
  const when = {
    key: 'date',
    header: t('planilla.col.date'),
    render: (r) => date.format(new Date(r.date))
  }
  if (type === 'purchases') {
    return [
      row,
      when,
      { key: 'name', header: t('planilla.col.ingredient') },
      {
        key: 'quantity',
        header: t('planilla.col.quantity'),
        align: 'right',
        render: (r) => fmt.qty(r.quantity, r.baseUnit)
      },
      {
        key: 'unitCost',
        header: t('planilla.col.unitCost'),
        align: 'right',
        render: (r) => fmt.unitCost(r.unitCost, r.baseUnit)
      },
      {
        key: 'total',
        header: t('planilla.col.total'),
        align: 'right',
        render: (r) => fmt.moneyFine(r.total)
      }
    ]
  }
  if (type === 'recipes') {
    return [
      row,
      { key: 'recipe', header: t('planilla.col.dish') },
      { key: 'ingredient', header: t('planilla.col.ingredient') },
      {
        key: 'quantity',
        header: t('planilla.col.quantity'),
        align: 'right',
        render: (r) => fmt.qty(r.quantity, r.baseUnit)
      },
      {
        key: 'price',
        header: t('planilla.col.price'),
        align: 'right',
        render: (r) => fmt.money(r.price)
      }
    ]
  }
  return [
    row,
    when,
    { key: 'itemName', header: t('planilla.col.dish') },
    {
      key: 'quantity',
      header: t('planilla.col.quantity'),
      align: 'right',
      render: (r) => fmt.num(r.quantity)
    },
    {
      key: 'total',
      header: t('planilla.col.total'),
      align: 'right',
      render: (r) => fmt.moneyFine(r.total)
    }
  ]
}
