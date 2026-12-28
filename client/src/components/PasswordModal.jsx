// Cambio de la contraseña propia
import { useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import Modal from './layout/Modal.jsx'

const fieldClass =
  'mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function PasswordModal({ onClose }) {
  const { t } = useTenantConfig()
  const [form, setForm] = useState({ current: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api.post('/auth/password', form)
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal label={t('account.title')} size="max-w-sm" onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-3">
        <h2 className="pr-10 text-lg font-semibold">{t('account.title')}</h2>
        {['current', 'password'].map((field) => (
          <label key={field} className="block text-sm">
            {t(`account.${field}`)}
            <input
              className={fieldClass}
              type="password"
              required
              minLength={field === 'password' ? 8 : undefined}
              maxLength={72}
              autoComplete={field === 'password' ? 'new-password' : 'current-password'}
              value={form[field]}
              onChange={(e) => setForm({ ...form, [field]: e.target.value })}
            />
          </label>
        ))}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="text-sm text-ok">
            {t('account.done')}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || done}
          className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {t('account.save')}
        </button>
      </form>
    </Modal>
  )
}
