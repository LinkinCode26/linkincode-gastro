// [GastroLoyal] Pedidos de eliminación de datos (Ley 25.326): plazo de 5 días hábiles.
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const STATUS_STYLES = {
  open: 'bg-warn/10 text-warn',
  done: 'bg-ok/10 text-ok',
  rejected: 'bg-canvas text-muted'
}

export default function DataRequestsPanel({ onChanged }) {
  const { t, config } = useTenantConfig()
  const [status, setStatus] = useState('open') // 'open' | 'all'
  const [items, setItems] = useState(null)
  const [rejecting, setRejecting] = useState(null) // { id, reason }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

  useEffect(() => {
    let alive = true
    api
      .get('/loyal/requests', { params: { status: status === 'open' ? 'open' : undefined } })
      .then(({ data }) => alive && setItems(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [status, reloadKey])

  async function run(request) {
    setBusy(true)
    setError(null)
    try {
      await request()
      setRejecting(null)
      setReloadKey((k) => k + 1)
      onChanged?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const erase = (r) => {
    if (!window.confirm(fill(t('loyal.requests.eraseConfirm'), { name: r.customer.name }))) return
    run(() => api.delete(`/loyal/customers/${r.customer.id}`))
  }

  const columns = [
    {
      key: 'customer',
      header: t('loyal.requests.col.customer'),
      render: (r) => r.customer?.name ?? t('loyal.requests.deleted')
    },
    {
      key: 'receivedAt',
      header: t('loyal.requests.col.received'),
      render: (r) => date.format(new Date(r.receivedAt))
    },
    {
      key: 'dueAt',
      header: t('loyal.requests.col.due'),
      render: (r) => (
        <span className={r.overdue ? 'font-medium text-danger' : ''}>
          {date.format(new Date(r.dueAt))}
          {r.overdue && ` · ${t('loyal.requests.overdue')}`}
        </span>
      )
    },
    {
      key: 'status',
      header: t('loyal.requests.col.status'),
      render: (r) => (
        <span className={`rounded-pill px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[r.status]}`}>
          {t(`loyal.requests.status.${r.status}`)}
        </span>
      )
    },
    {
      key: 'action',
      header: t('loyal.requests.col.action'),
      render: (r) =>
        r.status === 'open' && (
          <span className="flex items-center gap-3">
            {r.customer && (
              <button type="button" disabled={busy} className="text-danger" onClick={() => erase(r)}>
                {t('loyal.requests.erase')}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className="text-muted hover:text-ink"
              onClick={() => setRejecting({ id: r.id, reason: '' })}
            >
              {t('loyal.requests.reject')}
            </button>
          </span>
        )
    }
  ]

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">{t('loyal.requests.title')}</h2>
        <select
          aria-label={t('loyal.requests.col.status')}
          className="ml-auto rounded-lg border border-border bg-surface px-3 py-1.5 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="open">{t('loyal.requests.open')}</option>
          <option value="all">{t('loyal.requests.all')}</option>
        </select>
      </header>
      <p className="text-sm text-muted">{t('loyal.requests.intro')}</p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!items && !error && <p className="text-sm text-muted">{t('app.loading')}</p>}
      {items && <DataTable columns={columns} rows={items} empty={t('loyal.requests.empty')} />}

      {rejecting && (
        <form
          className="flex flex-wrap items-center gap-3 border-t border-border pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => api.post(`/loyal/requests/${rejecting.id}/reject`, { reason: rejecting.reason }))
          }}
        >
          <input
            aria-label={t('loyal.requests.reason')}
            placeholder={t('loyal.requests.reason')}
            required
            minLength={3}
            maxLength={300}
            className="min-w-64 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm"
            value={rejecting.reason}
            onChange={(e) => setRejecting({ ...rejecting, reason: e.target.value })}
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {t('loyal.requests.confirmReject')}
          </button>
          <button type="button" onClick={() => setRejecting(null)} className="text-sm text-muted">
            {t('loyal.requests.cancel')}
          </button>
        </form>
      )}
    </section>
  )
}