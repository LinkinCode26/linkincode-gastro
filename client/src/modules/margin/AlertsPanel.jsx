// Alertas de margen: platos bajo la meta e insumos que subieron
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../hooks/useFormat.js'

export default function AlertsPanel({ alerts, onSelectDish }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const empty = alerts && !alerts.belowTarget.length && !alerts.priceIncreases.length

  return (
    <section className="rounded-card border border-border bg-surface p-4 shadow-card">
      <h2 className="mb-3 text-base font-semibold">{t('margin.alerts.title')}</h2>
      {!alerts && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {empty && <p className="text-sm text-muted">{t('margin.alerts.none')}</p>}

      {alerts?.priceIncreases.length > 0 && (
        <>
          <h3 className="mb-1 text-sm font-medium text-muted">
            {t('margin.alerts.priceIncreases')}
          </h3>
          <ul className="mb-4 space-y-2 text-sm">
            {alerts.priceIncreases.slice(0, 5).map((a) => (
              <li key={a.ingredientId} className="flex items-baseline justify-between gap-2">
                <span>
                  {a.name}{' '}
                  <span className="text-xs text-muted">
                    ({fill(t('margin.alerts.dishesUsing'), { n: a.dishes })})
                  </span>
                </span>
                <span className="font-medium tabular-nums text-danger">
                  {fmt.signedPct(a.percent)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {alerts?.belowTarget.length > 0 && (
        <>
          <h3 className="mb-1 text-sm font-medium text-muted">{t('margin.alerts.belowTarget')}</h3>
          <ul className="space-y-2 text-sm">
            {alerts.belowTarget.slice(0, 5).map((d) => (
              <li key={d.id} className="flex items-baseline justify-between gap-2">
                <button
                  type="button"
                  className="text-left hover:text-brand"
                  onClick={() => onSelectDish(d.id)}
                >
                  {d.name}
                </button>
                <span className="tabular-nums text-warn">{fmt.pct(d.margin)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}