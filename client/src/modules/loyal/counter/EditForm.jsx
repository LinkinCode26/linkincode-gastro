import { useState } from 'react'
import api, { errorMessage } from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fieldClass, primaryBtn } from './styles.js'

export default function EditForm({ customer, onSaved, onCancel }) {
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
