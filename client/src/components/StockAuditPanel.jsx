// [GastroFlow] Comparador de stock teórico vs. conteo físico
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill, useFormat } from '../hooks/useFormat.js'
import DataTable from './layout/DataTable.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const STATUS_STYLES = {
  ok: 'bg-ok-soft text-ok',
  shortage: 'bg-danger-soft text-danger',
  surplus: 'bg-warn-soft text-warn',
  noBase: 'bg-canvas text-muted'
}
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function StockAuditPanel({ data, counts, selectedId, onSelect }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })
  const countLabel = (c) => `${date.format(new Date(c.countedAt))}${c.warehouse ? ` · ${c.warehouse}` : ''}`

  const stock = (key) => (l) => fmt.stock(l[key], l.baseUnit)
  const columns = [
    { key: 'name', header: t('flow.audit.col.ingredient') },
    { key: 'base', header: t('flow.audit.col.base'), align: 'right', render: stock('base') },
    { key: 'purchased', header: t('flow.audit.col.purchased'), align: 'right', render: stock('purchased') },
    { key: 'consumed', header: t('flow.audit.col.consumed'), align: 'right', render: stock('consumed') },
    { key: 'wasted', header: t('flow.audit.col.wasted'), align: 'right', render: stock('wasted') },
    { key: 'expected', header: t('flow.audit.col.expected'), align: 'right', render: stock('expected') },
    { key: 'counted', header: t('flow.audit.col.counted'), align: 'right', render: stock('counted') },
    {
      key: 'variance',
      header: t('flow.audit.col.variance'),
      align: 'right',
      render: (l) => (
        <span
          className={
            l.status === 'shortage' ? 'text-danger' : l.status === 'surplus' ? 'text-warn' : ''
          }
        >
          {fmt.signedStock(l.variance, l.baseUnit)}
          {l.variancePercent != null && (
            <span className="text-xs text-muted"> ({fmt.signedPct(l.variancePercent)})</span>
          )}
        </span>
      )
    },
    {
      key: 'varianceCost',
      header: t('flow.audit.col.cost'),
      align: 'right',
      render: (l) => fmt.money(l.varianceCost)
    },
    {
      key: 'status',
      header: t('flow.audit.col.status'),
      render: (l) => (
        <span className={`rounded-pill px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[l.status]}`}>
          {t(`flow.audit.status.${l.status}`)}
        </span>
      )
    }
  ]

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">{t('stockTeoricoVsFisico')}</h2>
        {counts.length > 1 && (
          <select
            aria-label={t('flow.audit.pick')}
            className={`${fieldClass} ml-auto`}
            value={selectedId ?? data?.count?.id ?? ''}
            onChange={(e) => onSelect(e.target.value)}
          >
            {counts.map((c) => (
              <option key={c.id} value={c.id}>
                {countLabel(c)}
              </option>
            ))}
          </select>
        )}
      </header>

      {!data && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {data && !data.count && <p className="text-sm text-muted">{t('flow.audit.noCount')}</p>}

      {data?.count && (
        <>
          <p className="text-sm text-muted">
            {fill(t('flow.audit.countOf'), { date: date.format(new Date(data.count.countedAt)) })}.{' '}
            {fill(t('flow.audit.tolerance'), { n: fmt.num(data.tolerancePercent) })}
          </p>
          {data.summary.unmatchedSales > 0 && (
            <p className="text-sm text-warn">
              {fill(t('flow.audit.unmatchedSales'), { n: data.summary.unmatchedSales })}
            </p>
          )}
          {data.summary.noBase > 0 && (
            <p className="text-sm text-muted">{t('flow.audit.noBaseHint')}</p>
          )}
          <DataTable columns={columns} rows={data.lines} rowKey="ingredientId" />
        </>
      )}
    </section>
  )
}