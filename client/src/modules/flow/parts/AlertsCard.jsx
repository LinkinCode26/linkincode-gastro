import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../../hooks/useFormat.js'

export default function AlertsCard({ waste }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const heavy = waste?.summary.heavyDays ?? []
  const top = waste?.summary.topIngredients ?? []
  return (
    <section className="rounded-card border border-border bg-surface p-4 shadow-card">
      <h2 className="mb-3 text-base font-semibold">{t('flow.alerts.title')}</h2>
      {!waste && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {waste && !heavy.length && !top.length && (
        <p className="text-sm text-muted">{t('flow.alerts.none')}</p>
      )}
      {heavy.length > 0 && (
        <>
          <h3 className="mb-1 text-sm font-medium text-muted">{t('flow.alerts.heavyDays')}</h3>
          <ul className="mb-4 space-y-1 text-sm text-warn">
            {heavy.slice(0, 5).map((h) => (
              <li key={h.day}>
                {fill(t('flow.alerts.heavyDay'), {
                  day: h.day,
                  kg: fmt.num(h.kg),
                  limit: fmt.num(waste.summary.limitKg)
                })}
              </li>
            ))}
          </ul>
        </>
      )}
      {top.length > 0 && (
        <>
          <h3 className="mb-1 text-sm font-medium text-muted">{t('flow.alerts.top')}</h3>
          <ul className="space-y-2 text-sm">
            {top.map((i) => (
              <li key={i.ingredientId} className="flex items-baseline justify-between gap-2">
                <span>
                  {i.name}{' '}
                  <span className="text-xs text-muted">{fmt.stock(i.quantity, i.baseUnit)}</span>
                </span>
                <span className="font-medium tabular-nums text-danger">{fmt.money(i.cost)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
