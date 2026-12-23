// Ingreso por correo/contraseña o PIN de turno, con selector de sucursal
import { useState } from 'react'
import { Eye, EyeOff, Lock, Mail, MapPin } from 'lucide-react'
import { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import BrandLogo from './layout/BrandLogo.jsx'

const inputBase =
  'w-full rounded-lg border border-border bg-surface py-2.5 pl-9 text-ink focus:outline-2 focus:outline-brand'

function Field({ icon: Icon, label, children }) {
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      <span className="relative mt-1.5 block font-normal">
        <Icon
          aria-hidden="true"
          size={16}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
        />
        {children}
      </span>
    </label>
  )
}

export default function AuthModal() {
  const { brand, login, t } = useTenantConfig()
  const demo = brand?.demo // solo llega en tenants de demo
  const [email, setEmail] = useState(demo?.users[0]?.email ?? '')
  const [secret, setSecret] = useState(demo?.password ?? '')
  const [usePin, setUsePin] = useState(false)
  const [show, setShow] = useState(false)
  const [branchId, setBranchId] = useState(brand?.branches?.[0]?.id ?? '')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const demoSecret = (pin) => (pin ? demo.pin : demo.password)

  function switchMode(pin) {
    setUsePin(pin)
    setSecret(demo?.users.some((u) => u.email === email) ? demoSecret(pin) : '')
    setShow(false)
    setError(null)
  }

  function pickDemo(user) {
    setEmail(user.email)
    setSecret(demoSecret(usePin))
    setError(null)
  }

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
    <div className="grid min-h-screen min-h-dvh bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(160deg,#0c1727_0%,#0f1c30_100%)] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-brand/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 size-72 rounded-full bg-sky-400/10 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <BrandLogo size={26} logo={brand?.logo} />
          <span className="text-lg font-bold tracking-tight">{brand?.name}</span>
        </div>
        <div className="relative max-w-md space-y-3">
          <p className="text-3xl leading-tight font-bold tracking-tight">{t('auth.pitch')}</p>
          <p className="text-sm text-[#a9b7cc]">{t('app.tagline')}</p>
        </div>
        <p className="relative text-xs text-[#647794]">LinkinCode v1.0</p>
      </aside>

      <main className="flex items-center justify-center p-4 sm:p-8">
        <form
          onSubmit={onSubmit}
          className="w-full max-w-sm space-y-4 rounded-card border border-border bg-surface p-6 shadow-card sm:p-8"
        >
          <div className="flex items-center gap-3 lg:hidden">
            <BrandLogo size={24} logo={brand?.logo} />
            <span className="text-base font-bold tracking-tight">{brand?.name}</span>
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{t('auth.title')}</h1>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-canvas p-1" role="group">
            {[false, true].map((pin) => (
              <button
                key={String(pin)}
                type="button"
                aria-pressed={usePin === pin}
                onClick={() => switchMode(pin)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  usePin === pin ? 'bg-surface text-brand shadow-card' : 'text-muted hover:text-ink'
                }`}
              >
                {pin ? t('auth.tabPin') : t('auth.tabPassword')}
              </button>
            ))}
          </div>
          {demo && (
            <div role="group" aria-label={t('auth.demoUsers')}>
              <p className="mb-1.5 text-sm font-medium text-ink">{t('auth.demoUsers')}</p>
              <div className="grid grid-cols-2 gap-2">
                {demo.users.map((u) => (
                  <button
                    key={u.email}
                    type="button"
                    aria-pressed={email === u.email}
                    onClick={() => pickDemo(u)}
                    className={`rounded-lg border px-2 py-2 text-sm ${
                      email === u.email
                        ? 'border-brand bg-brand-soft font-medium text-brand'
                        : 'border-border text-muted hover:text-ink'
                    }`}
                  >
                    {t(`roles.${u.role}`)}
                  </button>
                ))}
              </div>
            </div>
          )}          

          <Field icon={Mail} label={t('auth.email')}>
            <input
              className={`${inputBase} pr-3`}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>

          <Field icon={Lock} label={usePin ? t('auth.pin') : t('auth.password')}>
            <input
              className={`${inputBase} pr-10`}
              required
              type={show ? 'text' : 'password'}
              inputMode={usePin ? 'numeric' : undefined}
              autoComplete={usePin ? 'one-time-code' : 'current-password'}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? t('auth.hideSecret') : t('auth.showSecret')}
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted hover:text-ink"
            >
              {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
          </Field>

          {brand?.branches?.length > 1 && (
            <Field icon={MapPin} label={t('app.branch')}>
              <select
                className={`${inputBase} pr-3`}
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
              >
                {brand.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-brand px-4 py-2.5 font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            {busy ? t('auth.submitting') : t('auth.submit')}
          </button>
        </form>
      </main>
    </div>
  )
}