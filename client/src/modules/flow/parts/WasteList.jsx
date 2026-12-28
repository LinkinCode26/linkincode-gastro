import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { useFormat } from '../../../hooks/useFormat.js'
import DataTable from '../../../components/layout/DataTable.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'

export default function WasteList({ waste }) {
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
