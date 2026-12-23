// Resumen general: KPIs de los módulos activos y una tarjeta con lo más importante de cada uno.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, useFormat } from '../hooks/useFormat.js'
import { visibleModules } from '../modules.registry.js'
import KpiCard from '../components/layout/KpiCard.jsx'
import PageHead from '../components/layout/PageHead.jsx'
import { Trash2 } from 'lucide-react'
import { AreaSpark, BarSpark, IconBadge, Ring } from '../components/charts/Sparks.jsx'
import { DishesCard, FlowCard, LoyalCard, PriceAlertsCard } from '../components/dashboard/DashboardCards.jsx'

const STATUS_TONE = { healthy: 'ok', tight: 'warn', review: 'danger', critical: 'danger' }

function marginKpis(d, t, fmt) {
  const curve = d.trend.map((p) => p.foodCost)
  const known = curve.filter((v) => v != null)
  const base = known.length > 1 ? known[0] : null
  const delta = d.foodCost != null && base != null ? d.foodCost - base : null
  return [
    {
      label: t('dashboard.margin.foodCost'),
      sub: t('dashboard.margin.foodCostSub'),
      value: fmt.pct(d.foodCost),
      hint:
        d.foodCost == null
          ? t('dashboard.margin.foodCostNone')
          : delta == null
            ? undefined
            : fill(t('dashboard.margin.foodCostVs'), { delta: fmt.signedPts(delta), base: fmt.pct(base) }),
      tone: delta == null ? 'neutral' : delta > 0.05 ? 'danger' : 'ok',
      art: <AreaSpark values={curve} />
    },
    {
      label: t('dashboard.margin.avgMargin'),
      sub: t('dashboard.margin.avgMarginSub'),
      value: fmt.pct(d.margin),
      hint: fill(t('dashboard.margin.avgMarginHint'), { n: fmt.num(d.targetMargin) }),
      tone: 'neutral',
      art: <BarSpark values={curve.slice(1).map((v) => (v == null ? null : 100 - v))} />
    },
    {
      label: t('dashboard.margin.atRisk'),
      sub: t('dashboard.margin.atRiskSub'),
      value: `${d.atRisk} / ${d.evaluated}`,
      hint: d.atRisk ? t('dashboard.margin.atRiskHint') : t('dashboard.margin.atRiskOk'),
      tone: d.atRisk ? 'danger' : 'ok'
    },
    d.worst
      ? {
          label: t('dashboard.margin.worst'),
          sub: d.worst.name,
          value: fmt.pct(d.worst.foodCost),
          hint: t(`estados.${d.worst.status}`),
          tone: STATUS_TONE[d.worst.status] ?? 'neutral'
        }
      : { label: t('dashboard.margin.worst'), value: '—' }
  ]
}

function flowKpis(d, t, fmt) {
  return [
    {
      label: fill(t('flow.kpi.waste'), { n: d.waste.days }),
      sub: t('merma'),
      value: fmt.money(d.waste.mermaCost),
      hint: t('flow.kpi.wasteHint'),
      tone: d.waste.mermaCost > 0 ? 'warn' : 'neutral',
      art: <IconBadge icon={Trash2} tone={d.waste.mermaCost > 0 ? 'warn' : 'ok'} />
    },
    {
      label: t('flow.kpi.shortage'),
      sub: t('stockTeoricoVsFisico'),
      value: d.hasCount ? fmt.money(d.shortageCost) : '—',
      hint: d.hasCount ? fill(t('dashboard.flow.surplus'), { n: fmt.money(d.surplusCost) }) : t('flow.kpi.noCount'),
      tone: d.hasCount ? (d.shortageCost > 0 ? 'danger' : 'ok') : 'neutral'
    },
    {
      label: t('flow.kpi.outOfTolerance'),
      value: d.hasCount ? d.outOfTolerance : '—',
      hint: fill(t('flow.kpi.outOfToleranceHint'), { n: fmt.num(d.tolerancePercent) }),
      tone: d.hasCount ? (d.outOfTolerance ? 'warn' : 'ok') : 'neutral'
    },
    {
      label: t('dashboard.flow.alerts'),
      value: d.waste.heavyDays,
      hint: fill(t('dashboard.flow.alertsHint'), { n: fmt.num(d.waste.limitKg) }),
      tone: d.waste.heavyDays ? 'danger' : 'ok'
    }
  ]
}

function loyalKpis(d, t) {
  return [
    {
      label: t('loyal.kpi.reactivated'),
      value: `${d.reactivated} / ${d.reactivationGoal}`,
      hint: fill(t('loyal.kpi.reactivatedHint'), { n: d.reactivationGoal }),
      tone: d.reactivated >= d.reactivationGoal ? 'ok' : 'neutral',
      art: <Ring value={d.reactivationGoal > 0 ? d.reactivated / d.reactivationGoal : 1} />
    },
    {
      label: t('loyal.kpi.inactive'),
      value: d.inactive,
      hint: fill(t('loyal.kpi.inactiveHint'), { n: d.inactiveDays }),
      tone: d.inactive ? 'warn' : 'ok'
    },
    { label: t('loyal.kpi.stamps'), value: d.stamps, hint: fill(t('loyal.kpi.stampsHint'), { n: d.redeems }) },
    { label: t('loyal.kpi.customers'), value: d.customers, hint: fill(t('loyal.kpi.customersHint'), { n: d.optedIn }) }
  ]
}

// Con los tres módulos: 2 de Margin, 1 de Flow y 1 de Loyal. Si no, se reparten por turnos hasta 4.
function pickKpis(pools) {
  if (pools.margin && pools.flow && pools.loyal) {
    return [pools.margin[0], pools.margin[1], pools.flow[0], pools.loyal[0]]
  }
  const lists = Object.values(pools)
  const out = []
  for (let i = 0; out.length < 4 && i < 4; i++) {
    for (const list of lists) if (out.length < 4 && list[i]) out.push(list[i])
  }
  return out
}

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