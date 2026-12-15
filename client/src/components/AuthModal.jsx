// Ingreso por correo/PIN de turno y selector de sucursal
import { useState } from 'react'
import { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'

const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2 text-ink focus:outline-2 focus:outline-brand'

export default function AuthModal() {
  const { brand, login, t } = useTenantConfig()
  const [email, setEmail] = useState('')
  const [secret, setSecret] = useState('')
  const [usePin, setUsePin] = useState(false)
  const [branchId, setBranchId] = useState(brand?.branches?.[0]?.id ?? '')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login({ email, ...(usePin ? { pin: secret } : { password: secret }) }, branchId)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-card border border-border bg-surface p-6 shadow-card"
      >
        <h1 className="text-xl font-semibold">{brand?.name}</h1>
        <p className="mb-5 text-sm text-muted">{t('auth.title')}</p>

        <label className="mb-3 block text-sm">
          {t('auth.email')}
          <input
            className={`${inputClass} mt-1`}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className="mb-3 block text-sm">
          {usePin ? t('auth.pin') : t('auth.password')}
          <input
            className={`${inputClass} mt-1`}
            required
            type="password"
            inputMode={usePin ? 'numeric' : undefined}
            autoComplete={usePin ? 'one-time-code' : 'current-password'}
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
        </label>

        {brand?.branches?.length > 1 && (
          <label className="mb-3 block text-sm">
            {t('app.branch')}
            <select
              className={`${inputClass} mt-1`}
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
            >
              {brand.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {error && (
          <p role="alert" className="mb-3 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-brand px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {busy ? t('auth.submitting') : t('auth.submit')}
        </button>
        <button
          type="button"
          onClick={() => {
            setUsePin(!usePin)
            setSecret('')
          }}
          className="mt-3 w-full text-center text-sm text-brand"
        >
          {usePin ? t('auth.usePassword') : t('auth.usePin')}
        </button>
      </form>
    </div>
  )
}
