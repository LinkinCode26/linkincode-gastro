import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import KpiCard from '../../components/layout/KpiCard.jsx'
import MarginSimulator from '../../components/MarginSimulator.jsx'
import InvoiceParserCSV from '../../components/InvoiceParserCSV.jsx'
import StatusPill from '../../components/StatusPill.jsx'
import AlertsPanel from './AlertsPanel.jsx'
import DishDetail from './DishDetail.jsx'

const STATUSES = ['healthy', 'tight', 'review', 'critical', 'incomplete']
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

function useDebounced(value, ms) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return v
}

export default function MarginHome() {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const canSimulate = usePermission('margin:simulate')
  const canImport = usePermission('import:write')
  const { targetMargin, priceAlertDays } = config.rules.margin

  const [filters, setFilters] = useState({ q: '', status: '', below: false })
  const q = useDebounced(filters.q, 300)
  const [list, setList] = useState({ items: [], total: 0 })
  const [summary, setSummary] = useState(null)
  const [alerts, setAlerts] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showImport, setShowImport] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)  
  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }))

  useEffect(() => {
    let alive = true
    Promise.all([api.get('/margin/summary'), api.get('/margin/alerts')])
      .then(([s, a]) => {
        if (!alive) return
        setSummary(s.data)
        setAlerts(a.data)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [reloadKey])

  useEffect(() => {
    let alive = true
    api
      .get('/margin/dishes', {
        params: {
          q: q || undefined,
          status: filters.status || undefined,
          belowTarget: filters.below ? 'true' : undefined,
          limit: 200
        }
      })
      .then(({ data }) => {
        if (!alive) return
        setList(data)
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(errorMessage(err))
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [q, filters.status, filters.below, reloadKey])

  const k = summary?.kpis
  const columns = [
    {
      key: 'name',
      header: t('margin.col.dish'),
      render: (d) => (
        <button
          type="button"
          className="text-left font-medium hover:text-brand"
          onClick={() => setSelectedId(d.id)}
        >
          {d.name}
        </button>
      )
    },
    {
      key: 'salePrice',
      header: t('margin.col.price'),
      align: 'right',
      render: (d) => fmt.money(d.salePrice)
    },
    {
      key: 'cost',
      header: t('margin.col.cost'),
      align: 'right',
      render: (d) => fmt.money(d.cost)
    },
    {
      key: 'foodCost',
      header: t('foodCost'),
      align: 'right',
      render: (d) => fmt.pct(d.foodCost)
    },
    {
      key: 'margin',
      header: t('margin.col.margin'),
      align: 'right',
      render: (d) => fmt.pct(d.margin)
    },
    {
      key: 'status',
      header: t('margin.col.status'),
      render: (d) => <StatusPill status={d.status} issue={d.issue} />
    }
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{t('escandallo')}</h1>
        {canImport && (
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            aria-expanded={showImport}
            className="ml-auto rounded-lg border border-border px-4 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
          >
            {t('planilla.button')}
          </button>
        )}
      </div>

      {showImport && (
        <InvoiceParserCSV
          onClose={() => setShowImport(false)}
          onImported={() => {
            setSelectedId(null)
            setReloadKey((k) => k + 1)
          }}
        />
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label={t('margin.search')}
            placeholder={t('margin.search')}
            className={`${fieldClass} w-56`}
            value={filters.q}
            onChange={(e) => setFilter({ q: e.target.value })}
          />
          <select
            aria-label={t('margin.col.status')}
            className={fieldClass}
            value={filters.status}
            onChange={(e) => setFilter({ status: e.target.value })}
          >
            <option value="">{t('margin.allStatuses')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'incomplete' ? t('margin.incompleteOption') : t(`estados.${s}`)}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={filters.below}
              onChange={(e) => setFilter({ below: e.target.checked })}
            />
            {fill(t('margin.belowTargetFilter'), { n: fmt.num(targetMargin) })}
          </label>
        </div>

        {loading ? (
          <p className="text-muted">{t('app.loading')}</p>
        ) : (
          <DataTable columns={columns} rows={list.items} empty={t('margin.empty')} />
        )}
      </div>

      {selectedId && (
        <DishDetail key={selectedId} dishId={selectedId} onClose={() => setSelectedId(null)} />
      )}

      <div className="grid gap-4 lg:grid-cols-[65fr_35fr]">
        {canSimulate && <MarginSimulator />}
        <AlertsPanel alerts={alerts} onSelectDish={setSelectedId} />
      </div>
    </div>
  )
}