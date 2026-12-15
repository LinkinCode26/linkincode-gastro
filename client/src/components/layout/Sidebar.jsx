// Layout: Sidebar
import { NavLink } from 'react-router-dom'
import { LayoutDashboard } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { visibleModules } from '../../modules.registry.js'

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
    isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white'
  }`

export default function Sidebar() {
  const { config, permissions, t } = useTenantConfig()
  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-sidebar p-4 text-white md:flex">
      <div className="mb-6 px-3 text-base font-semibold">{config.branding.name}</div>
      <nav className="flex flex-col gap-1">
        <NavLink to="/" end className={linkClass}>
          <LayoutDashboard size={18} /> {t('app.home')}
        </NavLink>
        {visibleModules(config, permissions).map((m) => (
          <NavLink key={m.id} to={m.path} className={linkClass}>
            <m.icon size={18} /> {t(`modules.${m.id}`)}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
