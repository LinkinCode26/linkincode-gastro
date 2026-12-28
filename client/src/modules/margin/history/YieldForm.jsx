// Rendimiento del insumo (neto / bruto). Lo usan el costo del plato y el stock teórico.
import { useState } from 'react'
import api, { errorMessage } from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { usePermission } from '../../../hooks/usePermission.js'

export default function YieldForm({ ingredient, onSaved }) {
  const { t } = useTenantConfig()
  const canWrite = usePermission('catalog:write')
  const [value, setValue] = useState(String(Math.round((ingredient.yield ?? 1) * 1000) / 10))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { ok, text }

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const { data } = await api.patch(`/catalog/ingredients/${ingredient._id}`, {
        yield: Number(value) / 100
      })
      onSaved?.(data)
      setMessage({ ok: true, text: t('margin.history.yieldSaved') })
    } catch (err) {
      setMessage({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3 text-sm">
      <label className="flex items-center gap-2">
        {t('margin.history.yield')}
        <input
          className="w-24 rounded-lg border border-border bg-surface px-3 py-1.5 text-right"
          type="number"
          min="1"
          max="100"
          step="0.1"
          required
          disabled={!canWrite}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {canWrite && (
        <button type="submit" disabled={busy} className="font-medium text-brand disabled:opacity-60">
          {t('margin.history.yieldSave')}
        </button>
      )}
      {message && (
        <span role="status" className={message.ok ? 'text-ok' : 'text-danger'}>
          {message.text}
        </span>
      )}
    </form>
  )
}
