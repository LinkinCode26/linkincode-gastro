// [GastroFlow] Carga de un conteo físico. Se escribe en kg, l o unidades; se guarda en unidad base.
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, INPUT_UNITS, toBaseQuantity } from '../hooks/useFormat.js'
import DataTable from './layout/DataTable.jsx'

const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function StockCountForm({ onSaved, onClose }) {
  const { t, config, branchId } = useTenantConfig()
  const warehouses = config.rules.flow.warehouses
  const [ingredients, setIngredients] = useState(null)
  const [values, setValues] = useState({}) // ingredientId -> texto escrito
  const [query, setQuery] = useState('')
  const [warehouse, setWarehouse] = useState(warehouses[0] ?? '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    api
      .get('/catalog/ingredients', { params: { active: true, limit: 500 } })
      .then(({ data }) => alive && setIngredients(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [])

  const lines = (ingredients ?? []).flatMap((i) => {
    const raw = values[i._id]
    const n = raw === undefined || raw === '' ? NaN : Number(raw)
    return Number.isFinite(n) && n >= 0
      ? [{ ingredientId: i._id, quantity: toBaseQuantity(n, i.baseUnit) }]
      : []
  })

  const key = query.trim().toLowerCase()
  const rows = (ingredients ?? []).filter((i) => !key || i.name.toLowerCase().includes(key))

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/flow/counts', {
        branchId,
        warehouse: warehouse || undefined,
        note: note.trim() || undefined,
        lines
      })
      onSaved?.(data)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const columns = [
    { key: 'name', header: t('flow.count.col.ingredient') },
    {
      key: 'count',
      header: t('flow.count.col.count'),
      align: 'right',
      render: (i) => (
        <span className="inline-flex items-center gap-2">
          <input
            aria-label={i.name}
            type="number"
            min="0"
            step="any"
            className={`${fieldClass} w-28 text-right`}
            value={values[i._id] ?? ''}
            onChange={(e) => setValues((v) => ({ ...v, [i._id]: e.target.value }))}
          />
          <span className="w-6 text-left text-sm text-muted">{INPUT_UNITS[i.baseUnit]?.label}</span>
        </span>
      )
    }
  ]

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex items-center gap-3">
        <h2 className="text-lg font-semibold">{t('flow.count.title')}</h2>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-sm text-muted hover:text-ink"
        >
          {t('flow.count.close')}
        </button>
      </header>
      <p className="text-sm text-muted">{t('flow.count.intro')}</p>

      <div className="flex flex-wrap items-center gap-3">
        {warehouses.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-muted">
            {t('flow.count.warehouse')}
            <select
              className={fieldClass}
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
            >
              {warehouses.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </label>
        )}
        <input
          type="search"
          aria-label={t('flow.count.search')}
          placeholder={t('flow.count.search')}
          className={`${fieldClass} w-56`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <input
          aria-label={t('flow.count.note')}
          placeholder={t('flow.count.note')}
          className={`${fieldClass} min-w-48 flex-1`}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {!ingredients && !error && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {ingredients && (
        <div className="max-h-96 overflow-y-auto">
          <DataTable columns={columns} rows={rows} rowKey="_id" empty={t('flow.count.empty')} />
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <span className="text-sm text-muted">{fill(t('flow.count.filled'), { n: lines.length })}</span>
        <button
          type="button"
          disabled={busy || !lines.length || !branchId}
          onClick={save}
          className="ml-auto rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy ? t('flow.count.saving') : t('flow.count.save')}
        </button>
      </div>
    </section>
  )
}