import { ArrowRight } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import KpiCard from '../../components/layout/KpiCard.jsx'
import StatusPill from '../StatusPill.jsx'
import { card, Step, ImpactBars } from './shared.jsx'

export default function SimResult({ result, busy }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const target = config.rules.margin.targetMargin
  const s = result?.summary
  return (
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
  )
}
