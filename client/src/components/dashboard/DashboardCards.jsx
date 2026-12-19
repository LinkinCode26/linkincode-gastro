// Resumen general: las tarjetas de cada módulo
import { Link } from 'react-router-dom'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import DataTable from '../layout/DataTable.jsx'
import StatusPill from '../StatusPill.jsx'
import { Ring } from '../charts/Sparks.jsx'

const cardClass = 'space-y-3 rounded-card border border-border bg-surface p-5 shadow-card'
const linkBtn =
  'block rounded-lg border border-border bg-slate-50 px-3 py-2 text-center text-[12.2px] font-semibold text-ink hover:bg-slate-100'

export function DishesCard({ data }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const canSimulate = usePermission('margin:simulate')
  const sim = data.simulation
  const columns = [
    { key: 'name', header: t('margin.col.dish'), render: (d) => <span className="font-medium">{d.name}</span> },
    { key: 'cost', header: t('margin.col.cost'), align: 'right', render: (d) => fmt.money(d.cost) },
    { key: 'salePrice', header: t('margin.col.price'), align: 'right', render: (d) => fmt.money(d.salePrice) },
    { key: 'foodCost', header: t('foodCost'), align: 'right', render: (d) => fmt.pct(d.foodCost) },
    { key: 'margin', header: t('margin.col.margin'), align: 'right', render: (d) => <b>{fmt.pct(d.margin)}</b> },
    {
      key: 'status',
      header: t('margin.col.status'),
      render: (d) => <StatusPill status={d.status} issue={d.issue} />
    }
  ]
  return (
    <section className={cardClass}>
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-[15.5px] font-semibold">{t('escandallo')}</h2>
        <Link to="/margin" className="ml-auto text-sm font-medium text-brand">
          {t('dashboard.margin.seeAll')}
        </Link>
      </header>
      <DataTable columns={columns} rows={data.dishes} empty={t('margin.empty')} />
      {canSimulate && sim && (
        <p className="simulator-banner">
          <span aria-hidden="true">✨</span>
          <span>
            {fill(t('dashboard.margin.simulator'), {
              pct: sim.percent,
              name: sim.name,
              n: sim.dishes,
              from: fmt.pct(sim.from),
              to: fmt.pct(sim.to)
            })}{' '}
            <Link to="/margin/simulador">{t('dashboard.margin.simulatorLink')}</Link>
          </span>
        </p>
      )}
    </section>
  )
}

export function PriceAlertsCard({ data }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  return (
    <section className={cardClass}>
      <div>
        <h2 className="text-sm font-semibold">{t('margin.alerts.priceIncreases')}</h2>
        <p className="text-xs text-muted">
          {fill(t('margin.kpi.priceIncreasesHint'), { n: config.rules.margin.priceAlertDays })}
        </p>
      </div>
      {data.priceIncreases.length === 0 ? (
        <p className="text-sm text-muted">{t('margin.alerts.none')}</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {data.priceIncreases.map((a) => (
            <li key={a.ingredientId} className="flex items-baseline justify-between gap-2">
              <span>
                {a.name}{' '}
                <span className="text-xs text-muted">({fill(t('margin.alerts.dishesUsing'), { n: a.dishes })})</span>
              </span>
              <span className="font-medium tabular-nums text-danger">{fmt.signedPct(a.percent)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function FlowCard({ data }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  return (
    <section className={cardClass}>
      <div>
        <h2 className="text-sm font-semibold">{t('dashboard.flow.cardTitle')}</h2>
        <p className="text-xs text-muted">{t('dashboard.flow.cardSub')}</p>
      </div>
      {!data.hasCount ? (
        <p className="text-sm text-muted">{t('dashboard.flow.noCount')}</p>
      ) : data.shortages.length === 0 ? (
        <p className="text-sm text-muted">{t('dashboard.flow.noShortages')}</p>
      ) : (
        <div>
          {data.shortages.map((s) => (
            <div key={s.ingredientId} className="stock-item">
              <div className="text-[12.6px] font-semibold">{s.name}</div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11.1px] text-muted">
                <span>
                  {t('flow.audit.col.expected')} <b className="text-ink">{fmt.stock(s.expected, s.baseUnit)}</b> |{' '}
                  {t('flow.audit.col.counted')} <b className="text-ink">{fmt.stock(s.counted, s.baseUnit)}</b>
                </span>
                <span className="font-semibold whitespace-nowrap text-danger">
                  {fill(t('dashboard.flow.missing'), { qty: fmt.stock(-s.variance, s.baseUnit) })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      <Link to="/flow" className={linkBtn}>
        {t('dashboard.flow.go')}
      </Link>
    </section>
  )
}

export function LoyalCard({ data }) {
  const { t } = useTenantConfig()
  const goal = data.reactivationGoal
  return (
    <section className={cardClass}>
      <div>
        <h2 className="text-sm font-semibold">{t('dashboard.loyal.cardTitle')}</h2>
        <p className="text-xs text-muted">{fill(t('dashboard.loyal.cardSub'), { n: data.inactiveDays })}</p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[12.6px] font-semibold">{fill(t('dashboard.loyal.recovered'), { n: data.reactivated })}</div>
          <div className="text-xs text-muted">{fill(t('dashboard.loyal.goal'), { n: goal })}</div>
        </div>
        <Ring value={goal > 0 ? data.reactivated / goal : 1} />
      </div>
      <span className="qr-badge">▣ {t('loyal.kpi.inactive')}: {data.inactive}</span>
      <Link to="/loyal" className={linkBtn}>
        {t('dashboard.loyal.go')}
      </Link>
    </section>
  )
}