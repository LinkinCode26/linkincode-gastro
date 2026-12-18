// [GastroLoyal] Tablero: KPIs del dueño y pestañas (mostrador, inactivos, novedades, pedidos de datos).
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { fill } from '../../hooks/useFormat.js'
import KpiCard from '../../components/layout/KpiCard.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import CampaignsPanel from './CampaignsPanel.jsx'
import CounterPanel from './CounterPanel.jsx'
import DataRequestsPanel from './DataRequestsPanel.jsx'
import InactivePanel from './InactivePanel.jsx'

export default function LoyalHome() {
  const { t } = useTenantConfig()
  const canCampaign = usePermission('loyal:campaign')
  const canData = usePermission('loyal:data')
  const tabs = [
    { id: 'counter', show: true },
    { id: 'inactive', show: canCampaign },
    { id: 'campaigns', show: canCampaign },
    { id: 'requests', show: canData }
  ].filter((x) => x.show)

  const [tab, setTab] = useState('counter')
  const [draft, setDraft] = useState(null) // audiencia con la que se abre "Novedades"
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const refresh = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    if (!canCampaign) return
    let alive = true
    api
      .get('/loyal/summary')
      .then(({ data }) => alive && setSummary(data))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [canCampaign, reloadKey])

  const s = summary
  return (
    <div className="space-y-6">
      <PageHead title={t('loyal.title')} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {canCampaign && (
        <div className="kpi-grid">
          <KpiCard
            label={t('loyal.kpi.customers')}
            value={s?.customers ?? '—'}
            hint={s ? fill(t('loyal.kpi.customersHint'), { n: s.optedIn }) : undefined}
          />
          <KpiCard
            label={t('loyal.kpi.inactive')}
            value={s?.inactive ?? '—'}
            hint={s ? fill(t('loyal.kpi.inactiveHint'), { n: s.inactiveDays }) : undefined}
            tone={s ? (s.inactive ? 'warn' : 'ok') : 'neutral'}
          />
          <KpiCard
            label={t('loyal.kpi.reactivated')}
            value={s ? `${s.reactivated} / ${s.reactivationGoal}` : '—'}
            hint={s ? fill(t('loyal.kpi.reactivatedHint'), { n: s.reactivationGoal }) : undefined}
            tone={s ? (s.reactivated >= s.reactivationGoal ? 'ok' : 'neutral') : 'neutral'}
          />
          <KpiCard
            label={t('loyal.kpi.stamps')}
            value={s?.stamps ?? '—'}
            hint={s ? fill(t('loyal.kpi.stampsHint'), { n: s.redeems }) : undefined}
          />
        </div>
      )}

      {canData && s?.overdueRequests > 0 && (
        <button
          type="button"
          onClick={() => setTab('requests')}
          className="w-full rounded-lg bg-danger/10 px-4 py-3 text-left text-sm font-medium text-danger"
        >
          {fill(t('loyal.overdue'), { n: s.overdueRequests })}
        </button>
      )}

      {tabs.length > 1 && (
        <nav className="flex flex-wrap gap-1 border-b border-border" aria-label={t('loyal.title')}>
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={tab === x.id}
              onClick={() => setTab(x.id)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm ${
                tab === x.id
                  ? 'border-brand font-medium text-brand'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {t(`loyal.tabs.${x.id}`)}
            </button>
          ))}
        </nav>
      )}

      {tab === 'counter' && <CounterPanel onChanged={refresh} />}
      {tab === 'inactive' && canCampaign && (
        <InactivePanel
          onCreateCampaign={() => {
            setDraft({ audience: 'inactive' })
            setTab('campaigns')
          }}
        />
      )}
      {tab === 'campaigns' && canCampaign && <CampaignsPanel draft={draft} />}
      {tab === 'requests' && canData && <DataRequestsPanel onChanged={refresh} />}
    </div>
  )
}