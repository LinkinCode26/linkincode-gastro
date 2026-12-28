import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../../hooks/useFormat.js'
import DataTable from '../../../components/layout/DataTable.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'

export default function StockSection({ stock }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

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
  )
}
