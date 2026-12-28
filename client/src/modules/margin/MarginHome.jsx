import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import InvoiceParserCSV from '../../components/InvoiceParserCSV.jsx'
import StatusPill from '../../components/StatusPill.jsx'
import AlertsPanel from './AlertsPanel.jsx'
import DishDetail from './DishDetail.jsx'
import Modal from '../../components/layout/Modal.jsx'
import useMarginData from './home/useMarginData.js'
import MarginKpis from './home/MarginKpis.jsx'

const STATUSES = ['healthy', 'tight', 'review', 'critical', 'incomplete']
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function MarginHome() {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const canImport = usePermission('import:write')
  const { targetMargin } = config.rules.margin

  const { filters, setFilter, list, summary, alerts, selectedId, setSelectedId, loading, error, showImport, setShowImport, setReloadKey } =
    useMarginData()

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
      <PageHead title={t('escandallo')} />
      <SectionTabs moduleId="margin" />

      {showImport && canImport && (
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

      <MarginKpis k={summary?.kpis} />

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
        <Modal label={t('escandallo')} size="max-w-6xl" onClose={() => setSelectedId(null)}>
          <DishDetail key={selectedId} dishId={selectedId} />
        </Modal>
      )}

      <AlertsPanel alerts={alerts} onSelectDish={setSelectedId} />
    </div>
  )
}