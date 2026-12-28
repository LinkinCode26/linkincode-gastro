import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { useFormat, fill } from '../../../hooks/useFormat.js'
import KpiCard from '../../../components/layout/KpiCard.jsx'

export default function MarginKpis({ k }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const { targetMargin, priceAlertDays } = config.rules.margin
  return (
    <>
      <div className="kpi-grid">
        <KpiCard
          label={t('margin.kpi.avgMargin')}
          value={fmt.pct(k?.avgMargin)}
          hint={fill(t('margin.kpi.avgMarginHint'), { n: fmt.num(targetMargin) })}
          tone={k?.avgMargin == null ? 'neutral' : k.avgMargin >= targetMargin ? 'ok' : 'warn'}
        />
        <KpiCard
          label={t('margin.kpi.belowTarget')}
          value={k?.belowTarget ?? '—'}
          hint={fill(t('margin.kpi.belowTargetHint'), { n: fmt.num(targetMargin) })}
          tone={k ? (k.belowTarget ? 'warn' : 'ok') : 'neutral'}
        />
        <KpiCard
          label={t('margin.kpi.incomplete')}
          value={k?.incomplete ?? '—'}
          hint={t('margin.kpi.incompleteHint')}
          tone={k ? (k.incomplete ? 'warn' : 'ok') : 'neutral'}
        />
        <KpiCard
          label={t('margin.kpi.priceIncreases')}
          value={k?.priceIncreases ?? '—'}
          hint={fill(t('margin.kpi.priceIncreasesHint'), { n: priceAlertDays })}
          tone={k ? (k.priceIncreases ? 'warn' : 'ok') : 'neutral'}
        />
      </div>
    </>
  )
}
