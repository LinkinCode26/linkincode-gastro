// Ajustes del sistema: módulos contratados y reglas del comercio (solo dueño: config:write)
import { useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { MODULES } from '../modules.registry.js'
import PageHead from '../components/layout/PageHead.jsx'
import ModulesSection from './settings/ModulesSection.jsx'

const IDS = MODULES.map((m) => m.id)
// Cada regla pertenece a un módulo y solo se muestra si ese módulo está activo.
const RULES = [
  { mod: 'margin', key: 'targetMargin', min: 40, max: 85, step: 1 },
  { mod: 'flow', key: 'wasteAlertKg', min: 0.5, step: 0.5 },
  { mod: 'loyal', key: 'inactiveDays', min: 7, max: 180, step: 1 },
  { mod: 'loyal', key: 'stampsPerReward', min: 4, max: 15, step: 1 }
]

const box = 'space-y-4 rounded-card border border-border bg-surface p-4 shadow-card'
const fieldClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function SettingsView() {
  const { t, config, updateConfig } = useTenantConfig()
  const [draft, setDraft] = useState({}) // 'margin.targetMargin' -> texto escrito
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  const rules = RULES.filter((r) => config.modules[r.mod])
  const valueOf = (r) => draft[`${r.mod}.${r.key}`] ?? String(config.rules[r.mod][r.key])

  async function send(patch) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const { data } = await api.patch('/settings', patch)
      updateConfig(data.config)
      setNotice(t('settings.saved'))
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const setModules = (active) =>
    send({ modules: Object.fromEntries(IDS.map((id) => [id, active.includes(id)])) })

  async function saveRules(e) {
    e.preventDefault()
    const patch = {}
    for (const r of rules) patch[r.mod] = { ...patch[r.mod], [r.key]: Number(valueOf(r)) }
    if (await send({ rules: patch })) setDraft({})
  }

  return (
    <div className="space-y-6">
      <PageHead title={t('settings.title')} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-ok">
          {notice}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ModulesSection busy={busy} setModules={setModules} />

        <form onSubmit={saveRules} className={box}>
          <h2 className="text-base font-semibold">{t('settings.rules.title')}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {rules.map((r) => (
              <label key={`${r.mod}.${r.key}`} className="block text-sm">
                {t(`settings.rules.${r.key}`)}
                <input
                  className={`${fieldClass} mt-1`}
                  type="number"
                  required
                  min={r.min}
                  max={r.max}
                  step={r.step}
                  value={valueOf(r)}
                  onChange={(e) => setDraft((d) => ({ ...d, [`${r.mod}.${r.key}`]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy ? t('settings.rules.saving') : t('settings.rules.save')}
          </button>
        </form>
      </div>
    </div>
  )
}