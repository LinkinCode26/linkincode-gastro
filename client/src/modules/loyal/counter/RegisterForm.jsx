import { useState } from 'react'
import api, { errorMessage } from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill } from '../../../hooks/useFormat.js'
import { fieldClass, primaryBtn } from './styles.js'

export default function RegisterForm({ onCreated }) {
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
