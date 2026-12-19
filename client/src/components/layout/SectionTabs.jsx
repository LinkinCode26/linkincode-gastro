// Layout: SectionTabs (pestañas entre las pantallas de un módulo; solo en celular y tablet)
import { NavLink } from 'react-router-dom'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { MODULES, sectionTo, visibleSections } from '../../modules.registry.js'

export default function SectionTabs({ moduleId }) {
  const { permissions, t } = useTenantConfig()
  const mod = MODULES.find((m) => m.id === moduleId)
  const sections = visibleSections(mod, permissions)
  if (sections.length < 2) return null
  return (
    <nav
      className="flex gap-1 overflow-x-auto border-b border-border lg:hidden"
      aria-label={t(`app.sections.${moduleId}`)}
    >
      {sections.map((s) => (
        <NavLink
          key={s.id}
          to={sectionTo(mod, s)}
          end={s.path === ''}
          className={({ isActive }) =>
            `-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm ${
              isActive ? 'border-brand font-medium text-brand' : 'border-transparent text-muted hover:text-ink'
            }`
          }
        >
          {t(s.label)}
        </NavLink>
      ))}
    </nav>
  )
}