import api from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'

export default function RejectForm({ rejecting, setRejecting, run, busy }) {
  const { t } = useTenantConfig()
  return (
    <>
      {rejecting && (
        <form
          className="flex flex-wrap items-center gap-3 border-t border-border pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => api.post(`/loyal/requests/${rejecting.id}/reject`, { reason: rejecting.reason }))
          }}
        >
          <input
            aria-label={t('loyal.requests.reason')}
            placeholder={t('loyal.requests.reason')}
            required
            minLength={3}
            maxLength={300}
            className="min-w-64 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm"
            value={rejecting.reason}
            onChange={(e) => setRejecting({ ...rejecting, reason: e.target.value })}
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {t('loyal.requests.confirmReject')}
          </button>
          <button type="button" onClick={() => setRejecting(null)} className="text-sm text-muted">
            {t('loyal.requests.cancel')}
          </button>
        </form>
      )}
    </>
  )
}
