// Importador universal de compras, recetas y ventas (CSV genérico).
// Adaptadores de Fudo, Maxirest y Bistrosoft: bajo demanda (ROADMAP §9).
import { useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, useFormat } from '../hooks/useFormat.js'
import DataTable from './layout/DataTable.jsx'

const TYPES = ['purchases', 'recipes', 'sales']
const MAX_BYTES = 4 * 1024 * 1024 // el servidor acepta hasta 5 MB de JSON en /api/import
const AR_TZ = 'America/Argentina/Buenos_Aires'
const needsBranch = (type) => type !== 'recipes'

const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

// El decodificador respeta la codificación configurada para la caja del tenant (utf-8 o windows-1252).
async function readText(file, encoding) {
  return new TextDecoder(encoding || 'utf-8').decode(await file.arrayBuffer())
}

function templateFor(type, decimalSeparator) {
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

function downloadTemplate(type, decimalSeparator) {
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

function sampleColumns(type, t, fmt, date) {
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

export default function InvoiceParserCSV({ onImported, onClose }) {
  const { t, config, branches, branchId } = useTenantConfig()
  const fmt = useFormat()
  const { encoding, decimalSeparator } = config.pos.localeFormat
  const date = new Intl.DateTimeFormat(config.locale, { timeZone: AR_TZ })

  const [type, setType] = useState('purchases')
  const [branch, setBranch] = useState(branchId ?? branches[0]?.id ?? '')
  const [file, setFile] = useState(null) // { name, content }
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(null) // 'preview' | 'confirm' | null
  const [error, setError] = useState(null)

  const body = (f, tp, br) => ({
    fileName: f.name,
    content: f.content,
    ...(needsBranch(tp) && br ? { branchId: br } : {})
  })

  async function runPreview(f, tp, br) {
    setBusy('preview')
    setError(null)
    setPreview(null)
    try {
      const { data } = await api.post(`/import/${tp}/preview`, body(f, tp, br))
      setPreview(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function onPick(e) {
    const picked = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir el mismo archivo después de corregirlo
    if (!picked) return
    setResult(null)
    if (picked.size > MAX_BYTES) {
      setFile(null)
      setPreview(null)
      return setError(t('planilla.tooBig'))
    }
    const f = { name: picked.name, content: await readText(picked, encoding) }
    setFile(f)
    runPreview(f, type, branch)
  }

  function changeType(next) {
    setType(next)
    setResult(null)
    if (file) runPreview(file, next, branch)
  }

  function changeBranch(next) {
    setBranch(next)
    if (file) runPreview(file, type, next)
  }

  async function confirm() {
    setBusy('confirm')
    setError(null)
    try {
      const { data } = await api.post(`/import/${type}/confirm`, {
        ...body(file, type, branch),
        skipInvalid: preview.errorCount > 0
      })
      setResult(data)
      setPreview(null)
      setFile(null)
      onImported?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const blocked =
    !preview ||
    preview.alreadyImported ||
    preview.missingColumns.length > 0 ||
    preview.validRows === 0
  const errorRows = (preview?.errors ?? []).map((e, i) => ({ ...e, id: i }))

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex items-center gap-3">
        <h2 className="text-lg font-semibold">{t('importarCsv')}</h2>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-sm text-muted hover:text-ink"
        >
          {t('planilla.close')}
        </button>
      </header>
      <p className="text-sm text-muted">{t('planilla.intro')}</p>

      <div>
        <div className="mb-2 text-sm font-medium text-muted">{t('planilla.type')}</div>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((tp) => (
            <button
              key={tp}
              type="button"
              disabled={busy !== null}
              aria-pressed={type === tp}
              onClick={() => changeType(tp)}
              className={`rounded-lg border px-3 py-1.5 text-sm disabled:opacity-60 ${
                type === tp
                  ? 'border-brand bg-brand-soft font-medium text-brand'
                  : 'border-border text-muted hover:text-ink'
              }`}
            >
              {t(`planilla.types.${tp}`)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          {t(`planilla.columns.${type}`)}{' '}
          <button
            type="button"
            className="text-brand"
            onClick={() => downloadTemplate(type, decimalSeparator)}
          >
            {t('planilla.template')}
          </button>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {needsBranch(type) && branches.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-muted">
            {t('planilla.branch')}
            <select
              className={fieldClass}
              value={branch}
              disabled={busy !== null}
              onChange={(e) => changeBranch(e.target.value)}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label
          className={`cursor-pointer rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white focus-within:outline-2 ${
            busy !== null ? 'opacity-60' : ''
          }`}
        >
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={busy !== null}
            onChange={onPick}
          />
          {t('planilla.pick')}
        </label>
        {file && <span className="text-sm text-muted">{file.name}</span>}
      </div>

      {busy === 'preview' && <p className="text-sm text-muted">{t('planilla.reading')}</p>}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {preview && (
        <div className="space-y-4">
          <p className="text-sm font-medium">
            {fill(t('planilla.summary'), { valid: preview.validRows, total: preview.totalRows })}
          </p>

          {preview.alreadyImported && (
            <p role="alert" className="text-sm text-danger">
              {t('planilla.already')}
            </p>
          )}
          {preview.missingColumns.length > 0 && (
            <div role="alert" className="text-sm text-danger">
              <p>
                {fill(t('planilla.missingColumns'), {
                  cols: preview.missingColumns.map((f) => t(`planilla.fields.${f}`)).join(', ')
                })}
              </p>
              <p className="mt-1 text-muted">
                {t('planilla.foundColumns')} {preview.headers.join(' · ')}
              </p>
            </div>
          )}
          {preview.stats.newIngredients > 0 && (
            <p className="text-sm text-muted">
              {fill(t('planilla.newIngredients'), { n: preview.stats.newIngredients })}
            </p>
          )}
          {preview.stats.unmatchedSales > 0 && (
            <p className="text-sm text-warn">
              {fill(t('planilla.unmatchedSales'), { n: preview.stats.unmatchedSales })}
            </p>
          )}

          {preview.errorCount > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-danger">
                {t('planilla.errorsTitle')} ({preview.errorCount})
              </h3>
              <DataTable
                columns={[
                  { key: 'row', header: t('planilla.col.row') },
                  {
                    key: 'field',
                    header: t('planilla.col.field'),
                    render: (e) => t(`planilla.fields.${e.field}`)
                  },
                  { key: 'message', header: t('planilla.col.message') }
                ]}
                rows={errorRows}
              />
              {preview.errorCount > errorRows.length && (
                <p className="mt-1 text-xs text-muted">
                  {fill(t('planilla.errorsMore'), { n: errorRows.length })}
                </p>
              )}
            </div>
          )}

          {preview.validRows > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-muted">{t('planilla.sampleTitle')}</h3>
              <DataTable
                columns={sampleColumns(type, t, fmt, date)}
                rows={preview.sample.slice(0, 5)}
                rowKey="row"
              />
            </div>
          )}

          <button
            type="button"
            disabled={blocked || busy !== null}
            onClick={confirm}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy === 'confirm'
              ? t('planilla.importing')
              : preview.errorCount > 0
                ? t('planilla.confirmSkip')
                : t('planilla.confirm')}
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-1 rounded-lg bg-brand-soft p-3 text-sm">
          <p className="font-medium text-ok">{fill(t('planilla.done'), { n: result.imported })}</p>
          {result.skipped > 0 && <p>{fill(t('planilla.skippedRows'), { n: result.skipped })}</p>}
          {result.newIngredients > 0 && (
            <p>{fill(t('planilla.doneIngredients'), { n: result.newIngredients })}</p>
          )}
          {result.priceChanges > 0 && (
            <p>{fill(t('planilla.doneChanges'), { n: result.priceChanges })}</p>
          )}
          {result.recipes > 0 && <p>{fill(t('planilla.doneRecipes'), { n: result.recipes })}</p>}
          <button type="button" className="text-brand" onClick={() => setResult(null)}>
            {t('planilla.again')}
          </button>
        </div>
      )}
    </section>
  )
}