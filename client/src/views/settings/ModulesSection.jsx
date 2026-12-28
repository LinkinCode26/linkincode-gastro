import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { MODULES } from '../../modules.registry.js'

const IDS = MODULES.map((m) => m.id)
const COMBOS = [
  ['margin'],
  ['flow'],
  ['loyal'],
  ['margin', 'flow'],
  ['margin', 'loyal'],
  ['flow', 'loyal'],
  ['margin', 'flow', 'loyal']
]
const box = 'space-y-4 rounded-card border border-border bg-surface p-4 shadow-card'

export default function ModulesSection({ busy, setModules }) {
  const { t, config } = useTenantConfig()
  const canToggle = config.plan === 'demo'
  const current = IDS.filter((id) => config.modules[id]).sort().join()
  return (
    <>
      <section className={box}>
          <h2 className="text-base font-semibold">{t('settings.modules.title')}</h2>
          <ul className="divide-y divide-border-soft">
            {MODULES.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <span className="grid size-[34px] shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <m.icon size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13px]">{t(`modules.${m.id}`)}</b>
                  <span className="text-xs text-muted">{t(`settings.modules.desc.${m.id}`)}</span>
                </div>
                <label className="relative inline-block h-[22px] w-10 shrink-0">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    aria-label={t(`modules.${m.id}`)}
                    checked={config.modules[m.id]}
                    disabled={!canToggle || busy}
                    onChange={() =>
                      setModules(IDS.filter((id) => (id === m.id ? !config.modules[id] : config.modules[id])))
                    }
                  />
                  <span className="absolute inset-0 cursor-pointer rounded-full bg-slate-300 transition peer-checked:bg-brand peer-checked:before:translate-x-[18px] peer-disabled:cursor-default peer-disabled:opacity-60 before:absolute before:top-[3px] before:left-[3px] before:size-4 before:rounded-full before:bg-white before:transition" />
                </label>
              </li>
            ))}
          </ul>

          {canToggle ? (
            <div className="space-y-2">
              <p className="text-xs text-muted">{t('settings.modules.combos')}</p>
              <div className="flex flex-wrap gap-1.5">
                {COMBOS.map((c) => (
                  <button
                    key={c.join()}
                    type="button"
                    disabled={busy}
                    onClick={() => setModules(c)}
                    className={`rounded-pill border px-3 py-1.5 text-sm disabled:opacity-60 ${
                      [...c].sort().join() === current
                        ? 'border-brand bg-brand text-white'
                        : 'border-border text-muted hover:text-ink'
                    }`}
                  >
                    {c.map((id) => t(`app.short.${id}`)).join(' + ')}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">{t('settings.modules.keepData')}</p>
            </div>
          ) : (
            <p className="text-xs text-muted">{t('settings.modules.locked')}</p>
          )}
        </section>
    </>
  )
}
