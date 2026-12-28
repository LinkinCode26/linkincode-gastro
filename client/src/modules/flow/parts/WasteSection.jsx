import { Scale, Trash2 } from 'lucide-react'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../../hooks/useFormat.js'
import KpiCard from '../../../components/layout/KpiCard.jsx'
import { IconBadge } from '../../../components/charts/Sparks.jsx'
import WasteList from './WasteList.jsx'
import AlertsCard from './AlertsCard.jsx'
import { WASTE_DAYS } from './useFlowData.js'

export default function WasteSection({ waste }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  return (
    <>
              <div className="kpi-grid">
                <KpiCard
                  label={fill(t('flow.kpi.waste'), { n: WASTE_DAYS })}
                  value={waste ? fmt.money(waste.summary.mermaCost) : '—'}
                  hint={t('flow.kpi.wasteHint')}
                  tone={waste?.summary.mermaCost > 0 ? 'warn' : 'neutral'}
                  art={<IconBadge icon={Trash2} tone={waste?.summary.mermaCost > 0 ? 'warn' : 'ok'} />}
                />
                <KpiCard
                  label={t('despostes')}
                  value={waste ? fmt.money(waste.summary.desposteCost) : '—'}
                  hint={t('flow.kpi.desposteHint')}
                  art={<IconBadge icon={Scale} />}
                />
              </div>
              <div className="grid gap-4 lg:grid-cols-[65fr_35fr]">
                <WasteList waste={waste} />
                <AlertsCard waste={waste} />
              </div>
            </>
  )
}
