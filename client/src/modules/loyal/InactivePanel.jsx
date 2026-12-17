// [GastroLoyal] Clientes que hace más de `inactiveDays` días no tienen sellos ni canjes.
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'

export default function InactivePanel({ onCreateCampaign }) {
  const { t, config } = useTenantConfig()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

  useEffect(() => {
    let alive = true
    api
      .get('/loyal/inactive', { params: { limit: 100 } })
      .then(({ data: d }) => alive && setData(d))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [])

  const columns = [
    { key: 'name', header: t('loyal.inactive.col.name') },
    {
      key: 'lastVisitAt',
      header: t('loyal.inactive.col.last'),
      render: (c) => date.format(new Date(c.lastVisitAt))
    },
    { key: 'daysSince', header: t('loyal.inactive.col.days'), align: 'right' },
    { key: 'rewardsAvailable', header: t('loyal.inactive.col.rewards'), align: 'right' },
    {
      key: 'marketingOptIn',
      header: t('loyal.inactive.col.news'),
      render: (c) => (c.marketingOptIn ? t('loyal.yes') : t('loyal.no'))
    },
    {
      key: 'phone',
      header: t('loyal.inactive.col.phone'),
      render: (c) => (c.phone ? `+${c.phone}` : '—')
    }
  ]

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">{t('loyal.inactive.title')}</h2>
        {data?.withConsent > 0 && (
          <button
            type="button"
            onClick={onCreateCampaign}
            className="ml-auto rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white"
          >
            {t('loyal.inactive.createCampaign')}
          </button>
        )}
      </header>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {data && (
        <>
          <p className="text-sm text-muted">
            {fill(t('loyal.inactive.intro'), { n: data.inactiveDays })}{' '}
            {fill(t('loyal.inactive.withConsent'), { n: data.withConsent })}
          </p>
          <DataTable columns={columns} rows={data.items} empty={t('loyal.inactive.empty')} />
        </>
      )}
    </section>
  )
}