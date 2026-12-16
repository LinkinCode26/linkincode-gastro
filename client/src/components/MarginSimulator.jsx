// [GastroMargin] Simulador de impacto por suba de insumos
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, useFormat } from '../hooks/useFormat.js'
import DataTable from './layout/DataTable.jsx'
import KpiCard from './layout/KpiCard.jsx'
import StatusPill from './StatusPill.jsx'

const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'
const newRow = () => ({ ingredientId: '', percent: '10' })

export default function MarginSimulator() {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const [ingredients, setIngredients] = useState([])
  const [rows, setRows] = useState([newRow()])
  const [result, setResult] = useState(null)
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

  const update = (i, patch) =>
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const usable = rows.filter(
    (r) => r.ingredientId && r.percent !== '' && Number.isFinite(Number(r.percent))
  )

  async function run() {
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/margin/simulate', {
        changes: usable.map((r) => ({ ingredientId: r.ingredientId, percent: Number(r.percent) }))
      })
      setResult(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'name', header: t('margin.col.dish') },
    {
      key: 'before',
      header: t('margin.col.before'),
      align: 'right',
      render: (r) => fmt.pct(r.before.margin)
    },
    {
      key: 'after',
      header: t('margin.col.after'),
      align: 'right',
      render: (r) => fmt.pct(r.after.margin)
    },
    {
      key: 'delta',
      header: t('margin.col.change'),
      align: 'right',
      render: (r) => (
        <span className={r.marginDelta < 0 ? 'text-danger' : r.marginDelta > 0 ? 'text-ok' : ''}>
          {fmt.signedPts(r.marginDelta)}
        </span>
      )
    },
    {
      key: 'status',
      header: t('margin.col.status'),
      render: (r) => <StatusPill status={r.after.status} issue={r.after.issue} />
    }
  ]

  return (
    <section className="rounded-card border border-border bg-surface p-4 shadow-card">
      <h2 className="text-base font-semibold">{t('margin.sim.title')}</h2>
      <p className="mb-4 text-sm text-muted">{t('margin.sim.intro')}</p>

      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('margin.sim.ingredient')}
              className={`${fieldClass} min-w-48 flex-1`}
              value={r.ingredientId}
              onChange={(e) => update(i, { ingredientId: e.target.value })}
            >
              <option value="">{t('margin.sim.choose')}</option>
              {ingredients.map((ing) => (
                <option key={ing._id} value={ing._id}>
                  {ing.name}
                </option>
              ))}
            </select>
            <input
              aria-label={t('margin.sim.percent')}
              className={`${fieldClass} w-24 text-right`}
              type="number"
              step="0.1"
              min={-100}
              max={1000}
              value={r.percent}
              onChange={(e) => update(i, { percent: e.target.value })}
            />
            <span className="text-sm text-muted">%</span>
            {rows.length > 1 && (
              <button
                type="button"
                className="text-sm text-muted hover:text-ink"
                onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))}
              >
                {t('margin.sim.remove')}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          className="text-sm text-brand"
          onClick={() => setRows((rs) => [...rs, newRow()])}
        >
          + {t('margin.sim.add')}
        </button>
        <button
          type="button"
          disabled={busy || !usable.length}
          onClick={run}
          className="ml-auto rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy ? t('margin.sim.running') : t('margin.sim.run')}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard
              label={t('margin.sim.affected')}
              value={result.summary.affected}
              hint={
                result.summary.skipped
                  ? fill(t('margin.sim.skipped'), { n: result.summary.skipped })
                  : undefined
              }
            />
            <KpiCard
              label={t('margin.sim.newBelow')}
              value={result.summary.newBelowTarget}
              tone={result.summary.newBelowTarget ? 'danger' : 'ok'}
            />
            <KpiCard
              label={t('margin.sim.avgDelta')}
              value={fmt.signedPts(result.summary.avgMarginDelta)}
              tone={result.summary.avgMarginDelta < 0 ? 'warn' : 'neutral'}
            />
          </div>
          <DataTable columns={columns} rows={result.items} empty={t('margin.sim.noResult')} />
        </div>
      )}
    </section>
  )
}