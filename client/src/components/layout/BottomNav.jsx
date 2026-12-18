// Layout: BottomNav (menú inferior, solo en celular)
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, PanelLeft } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { visibleModules } from '../../modules.registry.js'

const linkClass = ({ isActive }) => `bn${isActive ? ' on' : ''}`

export default function BottomNav({ onOpenMenu }) {
  const { config, permissions, t } = useTenantConfig()
  return (
    <nav className="bnav" aria-label={t('app.quickNav')}>
      <NavLink to="/" end className={linkClass}>
        <LayoutDashboard aria-hidden="true" />
        <span>{t('app.home')}</span>
      </NavLink>
      {visibleModules(config, permissions).map((m) => (
        <NavLink key={m.id} to={m.path} className={linkClass}>
          <m.icon aria-hidden="true" />
          <span>{t(`app.short.${m.id}`)}</span>
        </NavLink>
      ))}
      <button type="button" className="bn" onClick={onOpenMenu}>
        <PanelLeft aria-hidden="true" />
        <span>{t('app.menu')}</span>
      </button>
    </nav>
  )
}