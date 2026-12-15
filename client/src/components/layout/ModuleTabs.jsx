// Layout: ModuleTabs (pestañas de los módulos activos)
import { NavLink } from 'react-router-dom'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { visibleModules } from '../../modules.registry.js'

export default function ModuleTabs() {
  const { config, permissions, t } = useTenantConfig()
  const modules = visibleModules(config, permissions)
  if (modules.length < 2) return null
  return (
    <nav className="flex gap-1 border-b border-border px-6 pt-3" aria-label="Módulos">
      {modules.map((m) => (
        <NavLink
          key={m.id}
          to={m.path}
          className={({ isActive }) =>
            `-mb-px border-b-2 px-4 py-2 text-sm ${
              isActive
                ? 'border-brand font-medium text-brand'
                : 'border-transparent text-muted hover:text-ink'
            }`
          }
        >
          {t(`modules.${m.id}`)}
        </NavLink>
      ))}
    </nav>
  )
}
