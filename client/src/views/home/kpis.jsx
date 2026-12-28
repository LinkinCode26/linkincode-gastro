import { Trash2 } from 'lucide-react'
import { fill } from '../../hooks/useFormat.js'
import { AreaSpark, BarSpark, IconBadge, Ring } from '../../components/charts/Sparks.jsx'

const STATUS_TONE = { healthy: 'ok', tight: 'warn', review: 'danger', critical: 'danger' }

export function marginKpis(d, t, fmt) {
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

export function flowKpis(d, t, fmt) {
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

export function loyalKpis(d, t) {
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
export function pickKpis(pools) {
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
