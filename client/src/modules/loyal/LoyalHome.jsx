import { useTenantConfig } from '../../hooks/useTenantConfig.js'

export default function LoyalHome() {
  const { t } = useTenantConfig()
  return (
    <section className="rounded-card border border-border bg-surface p-6 shadow-card">
      <h2 className="text-lg font-semibold">{t('modules.loyal')}</h2>
      <p className="mt-1 text-muted">{t('modules.soon')}</p>
    </section>
  )
}
