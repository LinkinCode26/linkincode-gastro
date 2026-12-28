import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill } from '../../../hooks/useFormat.js'
import { StampDots, CardLink } from './CardLink.jsx'
import EditForm from './EditForm.jsx'
import { primaryBtn, ghostBtn } from './styles.js'

export default function CustomerCard({ current, busy, act, canErase, erase, editing, setEditing, setCurrent, changed }) {
  const { t } = useTenantConfig()
  const c = current?.customer
  const messages = current
    ? [
        t(`loyal.counter.result.${current.kind}`),
        current.earnedReward && t('loyal.counter.result.reward'),
        current.reactivated && t('loyal.counter.result.reactivated')
      ].filter(Boolean)
    : []
  return (
    <>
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
    </>
  )
}
