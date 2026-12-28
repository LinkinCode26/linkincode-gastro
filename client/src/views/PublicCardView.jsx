// [GastroLoyal] Tarjeta del cliente: se abre desde el link que le da el local, sin iniciar sesión.
import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill } from '../hooks/useFormat.js'
import QRStampCard from '../components/QRStampCard.jsx'
import MyData from './card/MyData.jsx'
import Erasure from './card/Erasure.jsx'
import { boxClass } from './card/styles.js'

export default function PublicCardView({ code }) {
  const { t, brand } = useTenantConfig()
  const [card, setCard] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | missing | error
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '' })
  const base = `/public/loyal/card/${encodeURIComponent(code)}`

  const show = useCallback((data) => {
    setCard(data)
    setForm({ name: data.name, phone: data.phone ?? '', email: data.email ?? '' })
    setStatus('ready')
  }, [])

  useEffect(() => {
    let alive = true
    api
      .get(`/public/loyal/card/${encodeURIComponent(code)}`)
      .then(({ data }) => alive && show(data))
      .catch((err) => {
        if (!alive) return
        const s = err.response?.status
        setStatus(s === 404 || s === 403 ? 'missing' : 'error')
        setError(errorMessage(err))
      })
    return () => {
      alive = false
    }
  }, [code, show])

  async function run(request, doneMessage) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const { data } = await request()
      show(data)
      if (doneMessage) setNotice(doneMessage)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-muted">
        {t('app.loading')}
      </div>
    )
  }
  if (status !== 'ready') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-center">
        <p className="text-danger">{status === 'missing' ? t('loyal.card.missing') : error}</p>
      </div>
    )
  }

  const hasContact = Boolean(card.phone || card.email)
  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 bg-canvas p-4 text-ink">
      <QRStampCard card={card} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-ok">
          {notice}
        </p>
      )}

      <section className={boxClass}>
        <h2 className="text-base font-semibold">{t('loyal.card.news')}</h2>
        <p className="text-sm text-muted">
          {card.marketingOptIn ? t('loyal.card.newsOn') : t('loyal.card.newsOff')}
        </p>
        {!card.marketingOptIn && !hasContact && (
          <p className="text-sm text-warn">{t('loyal.card.needContact')}</p>
        )}
        <button
          type="button"
          disabled={busy || (!card.marketingOptIn && !hasContact)}
          onClick={() => run(() => api.post(`${base}/consent`, { granted: !card.marketingOptIn }))}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-brand hover:bg-brand-soft disabled:opacity-60"
        >
          {card.marketingOptIn ? t('loyal.card.unsubscribe') : t('loyal.card.subscribe')}
        </button>
      </section>

      <MyData {...{ form, setForm, busy, run, base }} />

      <Erasure {...{ card, busy, run, base }} />

      <p className="pb-6 text-xs text-muted">{fill(t('loyal.privacy'), { name: brand?.name })}</p>
    </main>
  )
}