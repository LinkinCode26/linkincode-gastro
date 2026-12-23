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
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import { Clock, Gift, QrCode } from 'lucide-react'
import { IconBadge, Ring } from '../../components/charts/Sparks.jsx'

export default function LoyalHome() {
  const { t } = useTenantConfig()
  const canCampaign = usePermission('loyal:campaign')
  const canData = usePermission('loyal:data')
  const navigate = useNavigate()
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
  const home = <Navigate to="/loyal" replace />

  return (
    <div className="space-y-6">
      <PageHead title={t('loyal.title')} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {canData && s?.overdueRequests > 0 && (
        <Link
          to="/loyal/pedidos"
          className="block w-full rounded-lg bg-danger/10 px-4 py-3 text-left text-sm font-medium text-danger"
        >
          {fill(t('loyal.overdue'), { n: s.overdueRequests })}
        </Link>
      )}

      <SectionTabs moduleId="loyal" />

      <Routes>
        <Route
          index
          element={
            <>
              {canCampaign && (
                <div className="kpi-grid">
                  <KpiCard
                    label={t('loyal.kpi.customers')}
                    value={s?.customers ?? '—'}
                    hint={s ? fill(t('loyal.kpi.customersHint'), { n: s.optedIn }) : undefined}
                    art={<IconBadge icon={Gift} />}
                  />
                  <KpiCard
                    label={t('loyal.kpi.inactive')}
                    value={s?.inactive ?? '—'}
                    hint={s ? fill(t('loyal.kpi.inactiveHint'), { n: s.inactiveDays }) : undefined}
                    tone={s ? (s.inactive ? 'warn' : 'ok') : 'neutral'}
                    art={<IconBadge icon={Clock} tone={s ? (s.inactive ? 'warn' : 'ok') : 'brand'} />}
                  />
                  <KpiCard
                    label={t('loyal.kpi.reactivated')}
                    value={s ? `${s.reactivated} / ${s.reactivationGoal}` : '—'}
                    hint={s ? fill(t('loyal.kpi.reactivatedHint'), { n: s.reactivationGoal }) : undefined}
                    tone={s ? (s.reactivated >= s.reactivationGoal ? 'ok' : 'neutral') : 'neutral'}
                    art={<Ring value={s ? (s.reactivationGoal > 0 ? s.reactivated / s.reactivationGoal : 1) : 0} />}
                  />
                  <KpiCard
                    label={t('loyal.kpi.stamps')}
                    value={s?.stamps ?? '—'}
                    hint={s ? fill(t('loyal.kpi.stampsHint'), { n: s.redeems }) : undefined}
                    art={<IconBadge icon={QrCode} />}
                  />
                </div>
              )}
              <CounterPanel onChanged={refresh} />
            </>
          }
        />
        <Route
          path="inactivos"
          element={
            canCampaign ? (
              <InactivePanel
                onCreateCampaign={() => {
                  setDraft({ audience: 'inactive' })
                  navigate('/loyal/novedades')
                }}
              />
            ) : (
              home
            )
          }
        />
        <Route path="novedades" element={canCampaign ? <CampaignsPanel draft={draft} /> : home} />
        <Route
          path="pedidos"
          element={canData ? <DataRequestsPanel onChanged={refresh} /> : home}
        />
        <Route path="*" element={home} />
      </Routes>
    </div>
  )
}