import api from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill } from '../../hooks/useFormat.js'
import { date, boxClass } from './styles.js'

export default function Erasure({ card, busy, run, base }) {
  const { t } = useTenantConfig()
  return (
    <>
      <section className={boxClass}>
        {card.erasureRequest ? (
          <p className="text-sm">
            {fill(t('loyal.card.erasePending'), {
              date: date.format(new Date(card.erasureRequest.receivedAt)),
              due: date.format(new Date(card.erasureRequest.dueAt))
            })}
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">{t('loyal.card.eraseHint')}</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('loyal.card.eraseConfirm'))) {
                  run(() => api.post(`${base}/erasure`, {}))
                }
              }}
              className="text-sm text-danger disabled:opacity-60"
            >
              {t('loyal.card.erase')}
            </button>
          </>
        )}
      </section>
    </>
  )
}
