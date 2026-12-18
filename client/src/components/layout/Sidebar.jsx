// Layout: Sidebar (marca, módulos activos; colapsable en escritorio y cajón en celular)
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, X } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { visibleModules } from '../../modules.registry.js'
import BrandLogo from './BrandLogo.jsx'

// Texto del ítem de cada módulo (los textos de es-AR.js, con los overrides del tenant)
const ITEM_LABEL = { margin: 'escandallo', flow: 'stockTeoricoVsFisico', loyal: 'loyal.title' }

const linkClass = ({ isActive }) => `nav-item${isActive ? ' active' : ''}`

export default function Sidebar({ collapsed, onClose }) {
  const { config, permissions, t } = useTenantConfig()
  const modules = visibleModules(config, permissions)

  function item(to, Icon, label, end = false) {
    return (
      <NavLink to={to} end={end} className={linkClass} title={collapsed ? label : undefined} onClick={onClose}>
        <Icon aria-hidden="true" />
        <span className="nav-label">{label}</span>
      </NavLink>
    )
  }

  return (
    <aside className="app-sidebar" id="app-sidebar" aria-label={t('app.navigation')}>
      <div className="app-brand">
        <BrandLogo size={24} />
        <div className="brand-text">
          <div className="brand-title">{config.branding.name}</div>
          <div className="brand-subtitle">{t('app.tagline')}</div>
        </div>
        <button type="button" className="sidebar-close" onClick={onClose} aria-label={t('app.closeMenu')}>
          <X size={16} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {item('/', LayoutDashboard, t('app.home'), true)}
        {modules.map((m) => (
          <div key={m.id}>
            <div className="nav-section">{t(`app.sections.${m.id}`)}</div>
            {item(m.path, m.icon, t(ITEM_LABEL[m.id] ?? `modules.${m.id}`))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="version-text">LinkinCode v1.0</div>
      </div>
    </aside>
  )
}
