// [GastroLoyal] Campañas: solo llegan a quienes aceptaron novedades y cada mensaje lleva el link de baja.
// El envío es manual (WhatsApp o correo desde el dispositivo del dueño); la app marca lo enviado.
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill } from '../../hooks/useFormat.js'
import { cardUrl } from '../../services/loyalLinks.js'
import DataTable from '../../components/layout/DataTable.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const fieldClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function CampaignsPanel({ draft }) {
  const { t, config, brand } = useTenantConfig()
  const [list, setList] = useState([])
  const [detail, setDetail] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState({
    name: '',
    channel: 'whatsapp',
    audience: draft?.audience ?? 'inactive',
    message: ''
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

  useEffect(() => {
    let alive = true
    api
      .get('/loyal/campaigns')
      .then(({ data }) => alive && setList(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [reloadKey])

  useEffect(() => {
    if (!openId) return
    let alive = true
    api
      .get(`/loyal/campaigns/${openId}`)
      .then(({ data }) => alive && setDetail(data))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [openId, reloadKey])

  async function create(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/loyal/campaigns', form)
      setForm((f) => ({ ...f, name: '', message: '' }))
      setOpenId(data.id)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const markSent = (customerId) =>
    api
      .post(`/loyal/campaigns/${openId}/sent/${customerId}`)
      .then(() => setReloadKey((k) => k + 1))
      .catch((err) => setError(errorMessage(err)))

  // El texto lleva el nombre y, al final, el link donde el cliente se da de baja.
  const messageFor = (r) =>
    `${detail.message.replaceAll('{nombre}', r.name.split(' ')[0])}\n\n${fill(
      t('loyal.campaigns.unsubscribe'),
      { url: cardUrl(r.cardCode) }
    )}`
  const linkFor = (r) => {
    const text = messageFor(r)
    return detail.channel === 'email'
      ? `mailto:${r.email}?subject=${encodeURIComponent(
          fill(t('loyal.campaigns.subject'), { name: brand?.name })
        )}&body=${encodeURIComponent(text)}`
      : `https://wa.me/${r.phone}?text=${encodeURIComponent(text)}`
  }

  const listColumns = [
    { key: 'name', header: t('loyal.campaigns.col.name') },
    {
      key: 'audience',
      header: t('loyal.campaigns.col.audience'),
      render: (c) => t(`loyal.campaigns.audiences.${c.audience}`)
    },
    {
      key: 'channel',
      header: t('loyal.campaigns.col.channel'),
      render: (c) => t(`loyal.campaigns.channels.${c.channel}`)
    },
    {
      key: 'createdAt',
      header: t('loyal.campaigns.col.date'),
      render: (c) => date.format(new Date(c.createdAt))
    },
    {
      key: 'sent',
      header: t('loyal.campaigns.col.sent'),
      align: 'right',
      render: (c) => `${c.sent} / ${c.total}`
    },
    {
      key: 'open',
      header: t('loyal.campaigns.col.action'),
      render: (c) => (
        <button type="button" className="text-brand" onClick={() => setOpenId(c.id)}>
          {t('loyal.campaigns.open')}
        </button>
      )
    }
  ]

  const recipientColumns = detail && [
    {
      key: 'name',
      header: t('loyal.campaigns.col.customer'),
      render: (r) => r.name ?? '—'
    },
    {
      key: 'contact',
      header: t('loyal.campaigns.col.contact'),
      render: (r) => (r.excluded ? '—' : detail.channel === 'email' ? r.email : `+${r.phone}`)
    },
    {
      key: 'action',
      header: t('loyal.campaigns.col.action'),
      render: (r) =>
        r.excluded ? (
          <span className="text-xs text-muted">{t('loyal.campaigns.excluded')}</span>
        ) : (
          <span className="flex items-center gap-3">
            {r.sentAt && <span className="text-xs text-ok">{t('loyal.campaigns.sentLabel')}</span>}
            <a
              href={linkFor(r)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand"
              onClick={() => markSent(r.customerId)}
            >
              {r.sentAt ? t('loyal.campaigns.sendAgain') : t('loyal.campaigns.send')}
            </a>
          </span>
        )
    }
  ]

  return (
    <div className="space-y-6">
      <form
        onSubmit={create}
        className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card"
      >
        <h2 className="text-base font-semibold">{t('loyal.campaigns.title')}</h2>
        <p className="text-sm text-muted">{t('loyal.campaigns.intro')}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            {t('loyal.campaigns.name')}
            <input
              className={`${fieldClass} mt-1`}
              required
              maxLength={80}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            {t('loyal.campaigns.channel')}
            <select
              className={`${fieldClass} mt-1`}
              value={form.channel}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}
            >
              {['whatsapp', 'email'].map((c) => (
                <option key={c} value={c}>
                  {t(`loyal.campaigns.channels.${c}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            {t('loyal.campaigns.audience')}
            <select
              className={`${fieldClass} mt-1`}
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
            >
              {['inactive', 'rewardPending', 'all'].map((a) => (
                <option key={a} value={a}>
                  {t(`loyal.campaigns.audiences.${a}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          {t('loyal.campaigns.message')}
          <textarea
            className={`${fieldClass} mt-1`}
            rows={3}
            required
            minLength={5}
            maxLength={600}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
          <span className="text-xs text-muted">{t('loyal.campaigns.messageHint')}</span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy ? t('loyal.campaigns.creating') : t('loyal.campaigns.create')}
        </button>
      </form>

      {detail && openId && (
        <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
          <header className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold">{detail.name}</h3>
            <span className="text-sm text-muted">
              {fill(t('loyal.campaigns.summary'), { sent: detail.sent, total: detail.total })}
            </span>
            <button
              type="button"
              className="ml-auto text-sm text-muted hover:text-ink"
              onClick={() => {
                setOpenId(null)
                setDetail(null)
              }}
            >
              {t('loyal.campaigns.close')}
            </button>
          </header>
          <DataTable columns={recipientColumns} rows={detail.recipients} rowKey="customerId" />
        </section>
      )}

      <DataTable columns={listColumns} rows={list} empty={t('loyal.campaigns.empty')} />
    </div>
  )
}