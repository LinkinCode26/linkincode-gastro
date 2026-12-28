import { Navigate, Route, Routes } from 'react-router-dom'
import { Package, TrendingDown } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import KpiCard from '../../components/layout/KpiCard.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import Modal from '../../components/layout/Modal.jsx'
import StockAuditPanel from '../../components/StockAuditPanel.jsx'
import StockCountForm from '../../components/StockCountForm.jsx'
import WasteLogModal from '../../components/WasteLogModal.jsx'
import { IconBadge } from '../../components/charts/Sparks.jsx'
import useFlowData from './parts/useFlowData.js'
import StockSection from './parts/StockSection.jsx'
import WasteSection from './parts/WasteSection.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'

export default function FlowHome() {
  const { t, config, branchId } = useTenantConfig()
  const fmt = useFormat()
  const canWrite = usePermission('flow:write')
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })
  const { countId, variance, counts, waste, stock, panel, setPanel, error, setPick, saved } =
    useFlowData(branchId)

  if (!branchId) return <p className="text-muted">{t('flow.noBranch')}</p>

  const s = variance?.summary
  const countDate = variance?.count
    ? fill(t('flow.audit.countOf'), { date: date.format(new Date(variance.count.countedAt)) })
    : t('flow.kpi.noCount')

  return (
    <div className="space-y-6">
      <PageHead title={t('flow.title')}>
        {canWrite && (
          <>
            <button
              type="button"
              onClick={() => setPanel(panel === 'count' ? null : 'count')}
              aria-expanded={panel === 'count'}
              className="rounded-lg border border-border bg-surface px-4 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
            >
              {t('flow.countButton')}
            </button>
            <button
              type="button"
              onClick={() => setPanel('waste')}
              className="rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white"
            >
              {t('flow.wasteButton')}
            </button>
          </>
        )}
      </PageHead>

      {panel === 'count' && (
        <Modal label={t('flow.count.title')} size="max-w-2xl" onClose={() => setPanel(null)}>
          <StockCountForm onSaved={saved} />
        </Modal>
      )}
      {panel === 'waste' && <WasteLogModal onSaved={saved} onClose={() => setPanel(null)} />}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <SectionTabs moduleId="flow" />

      <Routes>
        <Route
          index
          element={
            <>
              <div className="kpi-grid">
                <KpiCard
                  label={t('flow.kpi.shortage')}
                  value={s ? fmt.money(s.shortageCost) : '—'}
                  hint={countDate}
                  tone={s ? (s.shortageCost > 0 ? 'danger' : 'ok') : 'neutral'}
                  art={<IconBadge icon={TrendingDown} tone={s ? (s.shortageCost > 0 ? 'danger' : 'ok') : 'brand'} />}
                />
                <KpiCard
                  label={t('flow.kpi.outOfTolerance')}
                  value={s?.outOfTolerance ?? '—'}
                  hint={fill(t('flow.kpi.outOfToleranceHint'), {
                    n: fmt.num(variance?.tolerancePercent ?? config.rules.flow.varianceTolerancePercent)
                  })}
                  tone={s ? (s.outOfTolerance ? 'warn' : 'ok') : 'neutral'}
                  art={<IconBadge icon={Package} tone={s ? (s.outOfTolerance ? 'warn' : 'ok') : 'brand'} />}
                />
              </div>
              <StockAuditPanel
                data={variance}
                counts={counts}
                selectedId={countId}
                onSelect={(id) => setPick({ branchId, id })}
                onCount={canWrite ? () => setPanel('count') : undefined}                
              />
            </>
          }
        />
        <Route
          path="stock"
          element={
            <StockSection stock={stock} />
          }
        />

        <Route
          path="mermas"
          element={
            <WasteSection waste={waste} />
          }
        />
        <Route path="*" element={<Navigate to="/flow" replace />} />
      </Routes>
    </div>
  )
}
