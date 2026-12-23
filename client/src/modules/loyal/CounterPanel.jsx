// [GastroLoyal] Mostrador: buscar o escanear al cliente, sellar, canjear y registrar clientes nuevos.
import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { usePermission } from '../../hooks/usePermission.js'
import { useDebounced } from '../../hooks/useDebounced.js'
import { fill } from '../../hooks/useFormat.js'
import { CODE_LENGTH, cardUrl, normalizeCode } from '../../services/loyalLinks.js'
import QRScanner, { canScan } from '../../components/QRScanner.jsx'
import { UserPlus } from 'lucide-react'
import Modal from '../../components/layout/Modal.jsx'

const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'
const primaryBtn =
  'min-h-10 rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60'
const ghostBtn =
  'min-h-10 rounded-lg border border-border px-4 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft disabled:opacity-60'
const boxClass = 'space-y-3 rounded-card border border-border bg-surface p-4 shadow-card'

function StampDots({ stamps, total }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <li
          key={i}
          className={`grid size-6 place-items-center rounded-full border text-[10px] ${
            i < stamps ? 'border-brand bg-brand text-white' : 'border-border bg-surface text-muted'
          }`}
        >
          {i < stamps ? '✓' : i + 1}
        </li>
      ))}
    </ul>
  )
}

function CardLink({ code }) {
  const { t } = useTenantConfig()
  const [copied, setCopied] = useState(false)
  const url = cardUrl(code)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin permiso del portapapeles: el cliente puede escanear el QR */
    }
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-brand">{t('loyal.counter.link')}</summary>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <QRCodeSVG value={url} size={132} marginSize={2} />
        <div className="max-w-xs space-y-2">
          <p className="text-muted">{t('loyal.counter.linkHint')}</p>
          <button type="button" className="text-brand" onClick={copy}>
            {copied ? t('loyal.counter.copied') : t('loyal.counter.copy')}
          </button>
        </div>
      </div>
    </details>
  )
}

function RegisterForm({ onCreated }) {
  const { t, brand, branchId } = useTenantConfig()
  const [form, setForm] = useState({ name: '', phone: '', email: '', consent: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const hasContact = form.phone.trim() !== '' || form.email.trim() !== ''

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/loyal/customers', {
        name: form.name,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        marketingConsent: form.consent && hasContact,
        branchId: branchId ?? undefined
      })
      setForm({ name: '', phone: '', email: '', consent: false })
      onCreated(data.customer)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <h2 className="pr-10 text-base font-semibold">{t('loyal.register.title')}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm">
          {t('loyal.register.name')}
          <input
            className={`${fieldClass} mt-1 w-full`}
            required
            maxLength={80}
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          {t('loyal.register.phone')}
          <input
            className={`${fieldClass} mt-1 w-full`}
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
          <span className="text-xs text-muted">{t('loyal.register.phoneHint')}</span>
        </label>
        <label className="block text-sm">
          {t('loyal.register.email')}
          <input
            className={`${fieldClass} mt-1 w-full`}
            type="email"
            value={form.email}
            onChange={(e) => set({ email: e.target.value })}
          />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={form.consent && hasContact}
          disabled={!hasContact}
          onChange={(e) => set({ consent: e.target.checked })}
        />
        <span>
          {fill(t('loyal.consentText'), { name: brand?.name })}
          {!hasContact && (
            <span className="block text-xs text-muted">{t('loyal.register.consentNeedsContact')}</span>
          )}
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || !form.name.trim()} className={primaryBtn}>
        {busy ? t('loyal.register.submitting') : t('loyal.register.submit')}
      </button>
    </form>
  )
}

function EditForm({ customer, onSaved, onCancel }) {
  const { t } = useTenantConfig()
  const [form, setForm] = useState({
    name: customer.name,
    phone: customer.phone ?? '',
    email: customer.email ?? ''
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      // Un campo vacío borra ese dato.
      const { data } = await api.patch(`/loyal/customers/${customer.id}`, {
        name: form.name,
        phone: form.phone.trim(),
        email: form.email.trim()
      })
      onSaved(data.customer)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 border-t border-border pt-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          aria-label={t('loyal.register.name')}
          className={fieldClass}
          required
          maxLength={80}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          aria-label={t('loyal.register.phone')}
          className={fieldClass}
          type="tel"
          inputMode="tel"
          placeholder={t('loyal.register.phone')}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <input
          aria-label={t('loyal.register.email')}
          className={fieldClass}
          type="email"
          placeholder={t('loyal.register.email')}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? t('loyal.counter.saving') : t('loyal.counter.save')}
        </button>
        <button type="button" onClick={onCancel} className="text-sm text-muted hover:text-ink">
          {t('loyal.counter.cancel')}
        </button>
      </div>
    </form>
  )
}

export default function CounterPanel({ onChanged }) {
  const { t, branchId } = useTenantConfig()
  const canErase = usePermission('loyal:data')
  const [q, setQ] = useState('')
  const search = useDebounced(q.trim(), 300)
  const [results, setResults] = useState([])
  const [current, setCurrent] = useState(null) // { customer, kind, earnedReward, reactivated }
  const [scanning, setScanning] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [registering, setRegistering] = useState(false)  

  useEffect(() => {
    let alive = true
    api
      .get('/loyal/customers', { params: { q: search || undefined } })
      .then(({ data }) => alive && setResults(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [search, reloadKey])

  function changed() {
    setReloadKey((k) => k + 1)
    onChanged?.()
  }

  // kind: 'stamp' | 'redeem'; target: { code } o { customerId }
  async function act(kind, target) {
    setBusy(true)
    setError(null)
    setEditing(false)
    try {
      const { data } = await api.post(kind === 'stamp' ? '/loyal/stamps' : '/loyal/stamps/redeem', {
        ...target,
        branchId: branchId ?? undefined
      })
      setCurrent({ ...data, kind })
      changed()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function erase(customer) {
    if (!window.confirm(fill(t('loyal.counter.eraseConfirm'), { name: customer.name }))) return
    setBusy(true)
    setError(null)
    try {
      await api.delete(`/loyal/customers/${customer.id}`)
      setCurrent(null)
      changed()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const c = current?.customer
  const messages = current
    ? [
        t(`loyal.counter.result.${current.kind}`),
        current.earnedReward && t('loyal.counter.result.reward'),
        current.reactivated && t('loyal.counter.result.reactivated')
      ].filter(Boolean)
    : []

  return (
    <div className="space-y-6">
      <section className={boxClass}>
         <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">{t('loyal.counter.title')}</h2>
          <button
            type="button"
            className={`${ghostBtn} ml-auto inline-flex items-center gap-2`}
            onClick={() => setRegistering(true)}
          >
            <UserPlus size={16} aria-hidden="true" />
            {t('loyal.register.title')}
          </button>
        </div>
        <p className="text-sm text-muted">{t('loyal.counter.intro')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label={t('loyal.counter.search')}
            placeholder={t('loyal.counter.search')}
            className={`${fieldClass} min-w-56 flex-1`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {normalizeCode(q).length === CODE_LENGTH && (
            <button type="button" disabled={busy} className={primaryBtn} onClick={() => act('stamp', { code: q })}>
              {t('loyal.counter.stampCode')}
            </button>
          )}
          {canScan() ? (
            <button type="button" className={ghostBtn} onClick={() => setScanning((v) => !v)}>
              {t('loyal.counter.scan')}
            </button>
          ) : (
            <p className="text-xs text-muted">{t('loyal.counter.noScan')}</p>
          )}
        </div>

        {scanning && (
          <QRScanner
            onCode={(raw) => {
              setScanning(false)
              act('stamp', { code: raw })
            }}
            onClose={() => setScanning(false)}
          />
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        {current && (
          <div className="space-y-3 rounded-lg bg-brand-soft p-3" aria-live="polite">
            <p className="text-sm font-medium text-ok">{messages.join(' ')}</p>
            <div>
              <p className="font-semibold">{c.name}</p>
              <p className="text-sm text-muted">
                {fill(t('loyal.card.progress'), { n: c.stamps, total: c.stampsPerReward })}
                {c.rewardsAvailable > 0 && ` · ${fill(t('loyal.counter.rewards'), { n: c.rewardsAvailable })}`}
                {c.phone && ` · +${c.phone}`}
              </p>
              <div className="mt-2">
                <StampDots stamps={c.stamps} total={c.stampsPerReward} />
              </div>              
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} className={primaryBtn} onClick={() => act('stamp', { customerId: c.id })}>
                {t('loyal.counter.stamp')}
              </button>
              {c.rewardsAvailable > 0 && (
                <button type="button" disabled={busy} className={ghostBtn} onClick={() => act('redeem', { customerId: c.id })}>
                  {t('loyal.counter.redeem')}
                </button>
              )}
              <button type="button" disabled={busy} className={ghostBtn} onClick={() => setEditing((v) => !v)}>
                {t('loyal.counter.edit')}
              </button>
              {canErase && (
                <button type="button" disabled={busy} className="px-2 text-sm text-danger" onClick={() => erase(c)}>
                  {t('loyal.counter.erase')}
                </button>
              )}
            </div>
            {editing && (
              <EditForm
                key={c.id}
                customer={c}
                onCancel={() => setEditing(false)}
                onSaved={(customer) => {
                  setEditing(false)
                  setCurrent({ customer, kind: 'edited' })
                  changed()
                }}
              />
            )}
            <CardLink code={c.cardCode} />
          </div>
        )}

        <h3 className="pt-2 text-sm font-medium text-muted">{t('loyal.counter.list')}</h3>
        {results.length === 0 ? (
          <p className="text-sm text-muted">{t('loyal.counter.empty')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {results.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="font-medium">{r.name}</span>
                <span className="text-muted">
                  {fill(t('loyal.card.progress'), { n: r.stamps, total: r.stampsPerReward })}
                </span>
                {r.rewardsAvailable > 0 && (
                  <span className="rounded-pill bg-ok/10 px-2 py-0.5 text-xs text-ok">
                    {fill(t('loyal.counter.rewards'), { n: r.rewardsAvailable })}
                  </span>
                )}
                <span className="ml-auto flex gap-2">
                  <button type="button" disabled={busy} className={primaryBtn} onClick={() => act('stamp', { customerId: r.id })}>
                    {t('loyal.counter.stamp')}
                  </button>
                  {r.rewardsAvailable > 0 && (
                    <button type="button" disabled={busy} className={ghostBtn} onClick={() => act('redeem', { customerId: r.id })}>
                      {t('loyal.counter.redeem')}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {registering && (
        <Modal label={t('loyal.register.title')} size="max-w-2xl" onClose={() => setRegistering(false)}>
          <RegisterForm
            onCreated={(customer) => {
              setRegistering(false)
              setError(null)
              setCurrent({ customer, kind: 'created' })
              changed()
            }}
          />
        </Modal>
      )}
    </div>
  )
}