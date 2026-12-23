import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import KpiCard from '../../components/layout/KpiCard.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import StockAuditPanel from '../../components/StockAuditPanel.jsx'
import StockCountForm from '../../components/StockCountForm.jsx'
import WasteLogModal from '../../components/WasteLogModal.jsx'
import { Navigate, Route, Routes } from 'react-router-dom'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import { Package, Scale, Trash2, TrendingDown } from 'lucide-react'
import { IconBadge } from '../../components/charts/Sparks.jsx'
import Modal from '../../components/layout/Modal.jsx'

const WASTE_DAYS = 30
const AR_TZ = 'America/Argentina/Buenos_Aires'

function WasteList({ waste }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'short', timeZone: AR_TZ })
  const columns = [
    { key: 'date', header: t('flow.waste.col.date'), render: (w) => date.format(new Date(w.date)) },
    { key: 'name', header: t('flow.waste.col.ingredient') },
    {
      key: 'type',
      header: t('flow.waste.col.type'),
      render: (w) => t(`flow.waste.types.${w.type}`)
    },
    {
      key: 'quantity',
      header: t('flow.waste.col.quantity'),
      align: 'right',
      render: (w) => fmt.stock(w.quantity, w.baseUnit)
    },
    {
      key: 'cost',
      header: t('flow.waste.col.cost'),
      align: 'right',
      render: (w) => fmt.money(w.cost)
    }
  ]
  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <h2 className="text-base font-semibold">{t('merma')}</h2>
      <p className="text-sm text-muted">{t('flow.waste.desposteNote')}</p>
      {!waste ? (
        <p className="text-sm text-muted">{t('app.loading')}</p>
      ) : (
        <DataTable columns={columns} rows={waste.items} empty={t('flow.waste.empty')} />
      )}
    </section>
  )
}

function AlertsCard({ waste }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const heavy = waste?.summary.heavyDays ?? []
  const top = waste?.summary.topIngredients ?? []
  return (
    <section className="rounded-card border border-border bg-surface p-4 shadow-card">
      <h2 className="mb-3 text-base font-semibold">{t('flow.alerts.title')}</h2>
      {!waste && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {waste && !heavy.length && !top.length && (
        <p className="text-sm text-muted">{t('flow.alerts.none')}</p>
      )}
      {heavy.length > 0 && (
        <>
          <h3 className="mb-1 text-sm font-medium text-muted">{t('flow.alerts.heavyDays')}</h3>
          <ul className="mb-4 space-y-1 text-sm text-warn">
            {heavy.slice(0, 5).map((h) => (
              <li key={h.day}>
                {fill(t('flow.alerts.heavyDay'), {
                  day: h.day,
                  kg: fmt.num(h.kg),
                  limit: fmt.num(waste.summary.limitKg)
                })}
              </li>
            ))}
          </ul>
        </>
      )}
      {top.length > 0 && (
        <>
          <h3 className="mb-1 text-sm font-medium text-muted">{t('flow.alerts.top')}</h3>
          <ul className="space-y-2 text-sm">
            {top.map((i) => (
              <li key={i.ingredientId} className="flex items-baseline justify-between gap-2">
                <span>
                  {i.name}{' '}
                  <span className="text-xs text-muted">{fmt.stock(i.quantity, i.baseUnit)}</span>
                </span>
                <span className="font-medium tabular-nums text-danger">{fmt.money(i.cost)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export default function FlowHome() {
  const { t, config, branchId } = useTenantConfig()
  const fmt = useFormat()
  const canWrite = usePermission('flow:write')
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

  const [pick, setPick] = useState({ branchId: null, id: null }) // conteo elegido para comparar
  const countId = pick.branchId === branchId ? pick.id : undefined
  const [variance, setVariance] = useState(null)
  const [counts, setCounts] = useState([])
  const [waste, setWaste] = useState(null)
  const [stock, setStock] = useState(null)
  const [panel, setPanel] = useState(null) // 'count' | 'waste' | null
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Desvío del conteo elegido (por defecto, el último)
  useEffect(() => {
    if (!branchId) return
    let alive = true
    api
      .get('/flow/variance', { params: { branchId, countId } })
      .then(({ data }) => {
        if (!alive) return
        setVariance(data)
        setError(null)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [branchId, countId, reloadKey])

  useEffect(() => {
    if (!branchId) return
    let alive = true
    Promise.all([
      api.get('/flow/counts', { params: { branchId, limit: 20 } }),
      api.get('/flow/waste', { params: { branchId, days: WASTE_DAYS, limit: 20 } }),
      api.get('/flow/stock', { params: { branchId } })
    ])
      .then(([c, w, s]) => {
        if (!alive) return
        setCounts(c.data.items)
        setWaste(w.data)
        setStock(s.data)
        setError(null)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [branchId, reloadKey])

  function saved() {
    setPanel(null)
    setPick({ branchId, id: null })
    setReloadKey((k) => k + 1)
  }

  if (!branchId) return <p className="text-muted">{t('flow.noBranch')}</p>

  const s = variance?.summary
  const countDate = variance?.count
    ? fill(t('flow.audit.countOf'), { date: date.format(new Date(variance.count.countedAt)) })
    : t('flow.kpi.noCount')

  const stockColumns = [
    { key: 'name', header: t('flow.audit.col.ingredient') },
    {
      key: 'baseAt',
      header: t('flow.stock.since'),
      render: (i) => date.format(new Date(i.baseAt))
    },
    {
      key: 'expected',
      header: t('flow.stock.expected'),
      align: 'right',
      render: (i) => (
        <span className={i.expected < 0 ? 'text-danger' : ''}>{fmt.stock(i.expected, i.baseUnit)}</span>
      )
    },
    {
      key: 'value',
      header: t('flow.stock.value'),
      align: 'right',
      render: (i) => fmt.money(i.value)
    }
  ]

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
            <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
              <h2 className="text-base font-semibold">{t('flow.stock.title')}</h2>
              {stock?.summary.negative > 0 && (
                <p className="text-sm text-warn">{t('flow.stock.negative')}</p>
              )}
              {stock?.unmatchedSales > 0 && (
                <p className="text-sm text-warn">
                  {fill(t('flow.audit.unmatchedSales'), { n: stock.unmatchedSales })}
                </p>
              )}
              <DataTable
                columns={stockColumns}
                rows={stock?.items ?? []}
                rowKey="ingredientId"
                empty={t('flow.stock.empty')}
              />
            </section>
          }
        />

        <Route
          path="mermas"
          element={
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
          }
        />
        <Route path="*" element={<Navigate to="/flow" replace />} />
      </Routes>
    </div>
  )
}
