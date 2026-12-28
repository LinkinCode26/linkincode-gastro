// Resumen general: KPIs de los módulos activos y una tarjeta con lo más importante de cada uno.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, useFormat } from '../hooks/useFormat.js'
import { visibleModules } from '../modules.registry.js'
import KpiCard from '../components/layout/KpiCard.jsx'
import PageHead from '../components/layout/PageHead.jsx'
import { DishesCard, FlowCard, LoyalCard, PriceAlertsCard } from '../components/dashboard/DashboardCards.jsx'
import { marginKpis, flowKpis, loyalKpis, pickKpis } from './home/kpis.jsx'

export default function HomeView() {
  const { t, config, permissions, branchId } = useTenantConfig()
  const fmt = useFormat()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    api
      .get('/dashboard', { params: { branchId: branchId ?? undefined } })
      .then(({ data: d }) => {
        if (!alive) return
        setData(d)
        setError(null)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [branchId])

  const entries = Object.entries(data?.modules ?? {})
  const failed = entries.filter(([, v]) => v.error).map(([id]) => id)
  const m = Object.fromEntries(entries.filter(([, v]) => !v.error))
  const hasM = Boolean(m.margin)
  const hasF = Boolean(m.flow)
  const hasL = Boolean(m.loyal)

  const pools = {}
  if (hasM) pools.margin = marginKpis(m.margin, t, fmt)
  if (hasF) pools.flow = flowKpis(m.flow, t, fmt)
  if (hasL) pools.loyal = loyalKpis(m.loyal, t)
  const kpis = pickKpis(pools)

  const left = hasM ? <DishesCard data={m.margin} /> : hasF ? <FlowCard data={m.flow} /> : hasL ? <LoyalCard data={m.loyal} /> : null
  const right = []
  if (hasM && hasF) right.push(<FlowCard key="flow" data={m.flow} />)
  if (hasL && (hasM || hasF)) right.push(<LoyalCard key="loyal" data={m.loyal} />)
  if (hasM) right.push(<PriceAlertsCard key="alerts" data={m.margin} />)

  return (
    <div className="space-y-6">
      <PageHead title={t('dashboard.title')} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-muted">{t('app.loading')}</p>}

      {data && entries.length === 0 && (
        <section className="space-y-3 rounded-card border border-border bg-surface p-5 shadow-card">
          <p className="text-muted">{t('dashboard.noAccess')}</p>
          <div className="flex flex-wrap gap-2">
            {visibleModules(config, permissions).map((mod) => (
              <Link key={mod.id} to={mod.path} className="rounded-pill bg-brand-soft px-3 py-1 text-sm text-brand">
                {t(`modules.${mod.id}`)}
              </Link>
            ))}
          </div>
        </section>
      )}

      {failed.map((id) => (
        <p key={id} role="alert" className="text-sm text-danger">
          {fill(t('dashboard.unavailable'), { name: t(`modules.${id}`) })}
        </p>
      ))}

      {kpis.length > 0 && (
        <div className="kpi-grid">
          {kpis.map((k) => (
            <KpiCard key={k.label} {...k} />
          ))}
        </div>
      )}

      {left && (
        <div className={`workspace-grid${right.length ? '' : ' solo'}`}>
          <div>{left}</div>
          {right.length > 0 && <div className="side-stack">{right}</div>}
        </div>
      )}
    </div>
  )
}