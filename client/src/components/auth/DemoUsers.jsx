import { useTenantConfig } from '../../hooks/useTenantConfig.js'

export default function DemoUsers({ demo, email, pickDemo }) {
  const { t } = useTenantConfig()
  return (
    <>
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
    </>
  )
}
