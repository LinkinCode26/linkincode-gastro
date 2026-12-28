import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
const fieldClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function CampaignForm({ create, form, setForm, error, busy }) {
  const { t } = useTenantConfig()
  return (
    <>
      <form
        onSubmit={create}
        className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card"
      >
        <h2 className="text-base font-semibold">{t('loyal.campaigns.title')}</h2>
        <p className="text-sm text-muted">{t('loyal.campaigns.intro')}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            {t('loyal.campaigns.name')}
            <input
              className={`${fieldClass} mt-1`}
              required
              maxLength={80}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            {t('loyal.campaigns.channel')}
            <select
              className={`${fieldClass} mt-1`}
              value={form.channel}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}
            >
              {['whatsapp', 'email'].map((c) => (
                <option key={c} value={c}>
                  {t(`loyal.campaigns.channels.${c}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            {t('loyal.campaigns.audience')}
            <select
              className={`${fieldClass} mt-1`}
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
            >
              {['inactive', 'rewardPending', 'all'].map((a) => (
                <option key={a} value={a}>
                  {t(`loyal.campaigns.audiences.${a}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          {t('loyal.campaigns.message')}
          <textarea
            className={`${fieldClass} mt-1`}
            rows={3}
            required
            minLength={5}
            maxLength={600}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
          <span className="text-xs text-muted">{t('loyal.campaigns.messageHint')}</span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy ? t('loyal.campaigns.creating') : t('loyal.campaigns.create')}
        </button>
      </form>
    </>
  )
}
