// [GastroMargin] Simulador de impacto por suba de insumos
import { useEffect, useState } from 'react'
import { ArrowRight, Plus, Trash2 } from 'lucide-react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, useFormat } from '../hooks/useFormat.js'
import KpiCard from './layout/KpiCard.jsx'
import StatusPill from './StatusPill.jsx'

const QUICK = [5, 10, 20, 30]
const card = 'rounded-card border border-border bg-surface p-4 shadow-card'
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-brand'
const newRow = () => ({ ingredientId: '', percent: '10' })
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const pctWidth = (v) => `${clamp(v ?? 0, 0, 100)}%`

function Step({ n, children }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-semibold">
      <span className="grid size-6 place-items-center rounded-full bg-brand text-xs font-bold text-white">
        {n}
      </span>
      {children}
    </h2>
  )
}

function ChangeRow({ row, ingredients, canRemove, onChange, onRemove }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const ing = ingredients.find((i) => i._id === row.ingredientId)
  const pct = Number(row.percent)
  const valid = row.percent !== '' && Number.isFinite(pct)

  return (
    <div className="space-y-3 rounded-xl border border-border bg-slate-50 p-3">
      <div className="flex items-center gap-2">
        <select
          aria-label={t('margin.sim.ingredient')}
          className={`${fieldClass} min-w-0 flex-1`}
          value={row.ingredientId}
          onChange={(e) => onChange({ ingredientId: e.target.value })}
        >
          <option value="">{t('margin.sim.choose')}</option>
          {ingredients.map((i) => (
            <option key={i._id} value={i._id}>
              {i.name}
            </option>
          ))}
        </select>
        {canRemove && (
          <button
            type="button"
            className="icon-btn"
            onClick={onRemove}
            aria-label={t('margin.sim.remove')}
            title={t('margin.sim.remove')}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label={t('margin.sim.percent')}
          min={-50}
          max={100}
          step={1}
          className="min-w-0 flex-1 accent-brand"
          value={clamp(valid ? pct : 0, -50, 100)}
          onChange={(e) => onChange({ percent: e.target.value })}
        />
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <input
            aria-label={t('margin.sim.percent')}
            className={`${fieldClass} w-20 text-right`}
            type="number"
            step="0.1"
            min={-100}
            max={1000}
            value={row.percent}
            onChange={(e) => onChange({ percent: e.target.value })}
          />
          %
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={pct === q}
            onClick={() => onChange({ percent: String(q) })}
            className={`rounded-pill border px-2.5 py-1 text-xs font-medium ${
              pct === q
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-border bg-surface text-muted hover:text-ink'
            }`}
          >
            +{q} %
          </button>
        ))}
      </div>

      {ing?.unitCost > 0 && valid && (
        <p className="text-xs text-muted">
          {fill(t('margin.sim.costFrom'), {
            from: fmt.unitCost(ing.unitCost, ing.baseUnit),
            to: fmt.unitCost(ing.unitCost * (1 + pct / 100), ing.baseUnit)
          })}
        </p>
      )}
    </div>
  )
}

// Dos barras (antes / después) sobre una escala de 0 a 100 % de margen, con la meta marcada.
function ImpactBars({ before, after, target }) {
  const low = after < target
  return (
    <div className="relative space-y-1" aria-hidden="true">
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-slate-300" style={{ width: pctWidth(before) }} />
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${low ? 'bg-danger' : 'bg-ok'}`}
          style={{ width: pctWidth(after) }}
        />
      </div>
      <span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-ink/70" style={{ left: pctWidth(target) }} />
    </div>
  )
}

export default function MarginSimulator() {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const target = config.rules.margin.targetMargin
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

  const s = result?.summary

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('margin.sim.intro')}</p>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <section className={`${card} space-y-4 lg:sticky lg:top-20`}>
          <Step n={1}>{t('margin.sim.stepChanges')}</Step>
          <div className="space-y-3">
            {rows.map((r, i) => (
              <ChangeRow
                key={i}
                row={r}
                ingredients={ingredients}
                canRemove={rows.length > 1}
                onChange={(patch) => update(i, patch)}
                onRemove={() => setRows((rs) => rs.filter((_, k) => k !== i))}
              />
            ))}
          </div>
          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border py-2 text-sm font-medium text-brand hover:bg-brand-soft"
            onClick={() => setRows((rs) => [...rs, newRow()])}
          >
            <Plus size={16} aria-hidden="true" />
            {t('margin.sim.add')}
          </button>
          <button
            type="button"
            disabled={busy || !usable.length}
            onClick={run}
            className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? t('margin.sim.running') : t('margin.sim.run')}
          </button>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </section>

        <section className={`${card} space-y-4`}>
          <Step n={2}>{t('margin.sim.stepImpact')}</Step>

          {!result && (
            <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
              {t('margin.sim.idle')}
            </p>
          )}

          {result && (
            <div className={`space-y-4 transition-opacity ${busy ? 'opacity-60' : ''}`}>
              <div className="grid gap-3 sm:grid-cols-3">
                <KpiCard
                  label={t('margin.sim.affected')}
                  value={s.affected}
                  hint={s.skipped ? fill(t('margin.sim.skipped'), { n: s.skipped }) : undefined}
                />
                <KpiCard
                  label={t('margin.sim.newBelow')}
                  value={s.newBelowTarget}
                  tone={s.newBelowTarget ? 'danger' : 'ok'}
                />
                <KpiCard
                  label={t('margin.sim.avgDelta')}
                  value={fmt.signedPts(s.avgMarginDelta)}
                  tone={s.avgMarginDelta < 0 ? 'warn' : 'neutral'}
                />
              </div>

              {s.affected > 0 && (
                <p
                  role="status"
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                    s.newBelowTarget ? 'bg-danger-soft text-danger' : 'bg-ok-soft text-ok'
                  }`}
                >
                  {s.newBelowTarget
                    ? fill(t('margin.sim.verdictBad'), { n: s.newBelowTarget })
                    : t('margin.sim.verdictOk')}
                </p>
              )}

              {result.items.length === 0 ? (
                <p className="text-sm text-muted">{t('margin.sim.noResult')}</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span className="flex items-center gap-1.5">
                      <i className="inline-block h-1.5 w-4 rounded-full bg-slate-300" />
                      {t('margin.sim.legendBefore')}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <i className="inline-block h-1.5 w-4 rounded-full bg-ok" />
                      {t('margin.sim.legendAfter')}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <i className="inline-block h-3 w-0.5 bg-ink/70" />
                      {fill(t('margin.sim.target'), { n: fmt.num(target) })}
                    </span>
                  </div>

                  <ul className="divide-y divide-border-soft">
                    {result.items.map((r) => (
                      <li key={r.id} className="space-y-2 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-medium">{r.name}</span>
                          <StatusPill status={r.after.status} issue={r.after.issue} />
                          {r.crossedTarget && (
                            <span className="rounded-pill bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">
                              {t('margin.sim.crossed')}
                            </span>
                          )}
                          <span className="ml-auto flex items-center gap-1.5 text-sm tabular-nums">
                            <span className="text-muted">{fmt.pct(r.before.margin)}</span>
                            <ArrowRight size={14} className="text-muted" aria-hidden="true" />
                            <b>{fmt.pct(r.after.margin)}</b>
                            <span
                              className={
                                r.marginDelta < 0
                                  ? 'text-danger'
                                  : r.marginDelta > 0
                                    ? 'text-ok'
                                    : 'text-muted'
                              }
                            >
                              {fmt.signedPts(r.marginDelta)}
                            </span>
                          </span>
                        </div>
                        <ImpactBars before={r.before.margin} after={r.after.margin} target={target} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}