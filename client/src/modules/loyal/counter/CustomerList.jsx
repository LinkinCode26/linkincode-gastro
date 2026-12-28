import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill } from '../../../hooks/useFormat.js'
import { primaryBtn, ghostBtn } from './styles.js'

export default function CustomerList({ results, busy, act }) {
  const { t } = useTenantConfig()
  return (
    <>
        <h3 className="pt-2 text-sm font-medium text-muted">{t('loyal.counter.list')}</h3>
        {results.length === 0 ? (
          <p className="text-sm text-muted">{t('loyal.counter.empty')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {results.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="font-medium">{r.name}</span>
                <span className="text-muted">
                  {fill(t('loyal.card.progress'), { n: r.stamps, total: r.stampsPerReward })}
                </span>
                {r.rewardsAvailable > 0 && (
                  <span className="rounded-pill bg-ok/10 px-2 py-0.5 text-xs text-ok">
                    {fill(t('loyal.counter.rewards'), { n: r.rewardsAvailable })}
                  </span>
                )}
                <span className="ml-auto flex gap-2">
                  <button type="button" disabled={busy} className={primaryBtn} onClick={() => act('stamp', { customerId: r.id })}>
                    {t('loyal.counter.stamp')}
                  </button>
                  {r.rewardsAvailable > 0 && (
                    <button type="button" disabled={busy} className={ghostBtn} onClick={() => act('redeem', { customerId: r.id })}>
                      {t('loyal.counter.redeem')}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
