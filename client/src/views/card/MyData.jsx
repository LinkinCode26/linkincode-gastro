import api from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fieldClass, boxClass } from './styles.js'

export default function MyData({ form, setForm, busy, run, base }) {
  const { t } = useTenantConfig()
  return (
    <>
      <details className={boxClass}>
        <summary className="cursor-pointer text-base font-semibold">{t('loyal.card.data')}</summary>
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => api.patch(base, form), t('loyal.card.saved'))
          }}
        >
          <label className="block text-sm">
            {t('loyal.register.name')}
            <input
              className={`${fieldClass} mt-1`}
              required
              maxLength={80}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            {t('loyal.register.phone')}
            <input
              className={`${fieldClass} mt-1`}
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <span className="text-xs text-muted">{t('loyal.register.phoneHint')}</span>
          </label>
          <label className="block text-sm">
            {t('loyal.register.email')}
            <input
              className={`${fieldClass} mt-1`}
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {t('loyal.card.save')}
          </button>
        </form>
      </details>
    </>
  )
}
