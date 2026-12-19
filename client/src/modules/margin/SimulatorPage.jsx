import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import MarginSimulator from '../../components/MarginSimulator.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import SectionTabs from '../../components/layout/SectionTabs.jsx'

export default function SimulatorPage() {
  const { t } = useTenantConfig()
  return (
    <div className="space-y-6">
      <PageHead title={t('margin.sim.title')} />
      <SectionTabs moduleId="margin" />
      <MarginSimulator />
    </div>
  )
}