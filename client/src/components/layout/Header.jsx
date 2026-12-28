// Layout: Header (barra superior: menú, sucursal y turno, usuario y salida)
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, KeyRound, LogOut, MapPin, PanelLeft, Upload } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { useModule } from '../../hooks/useModule.js'
import { usePermission } from '../../hooks/usePermission.js'
import BrandLogo from './BrandLogo.jsx'
import PasswordModal from '../PasswordModal.jsx'

export default function Header({ onToggleMenu, menuExpanded }) {
  const { config, user, branches, branchId, setBranchId, shift, setShift, logout, t } = useTenantConfig()
  const navigate = useNavigate()
  const hasMargin = useModule('margin')
  const hasFlow = useModule('flow')
  const canImport = usePermission('import:write') && (hasMargin || hasFlow)
  const [changingPassword, setChangingPassword] = useState(false)
  const branch = branches.find((b) => b.id === branchId)
  const shifts = branch?.shifts ?? []

  return (
    <header className="topbar">
      <div className="top-brand">
        <BrandLogo size={22} />
        <span className="top-name">{config.branding.name}</span>
      </div>

      <div className="topbar-left">
        <button
          type="button"
          id="sidebar-toggle"
          className="icon-btn"
          onClick={onToggleMenu}
          aria-controls="app-sidebar"
          aria-expanded={menuExpanded}
          aria-label={t('app.toggleMenu')}
        >
          <PanelLeft size={18} />
        </button>

        {branch && (
          <div className="branch-select">
            <MapPin size={15} aria-hidden="true" />
            <select
              aria-label={t('app.branch')}
              value={branchId ?? ''}
              disabled={branches.length < 2}
              onChange={(e) => setBranchId(e.target.value)}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {t('app.branch')} {b.name}
                </option>
              ))}
            </select>
            {shifts.length > 0 && (
              <>
                <span className="sep" aria-hidden="true">
                  •
                </span>
                <select aria-label={t('app.shift')} value={shift ?? ''} onChange={(e) => setShift(e.target.value)}>
                  {shifts.map((s) => (
                    <option key={s} value={s}>
                      {t('app.shift')} {s}
                    </option>
                  ))}
                </select>
              </>
            )}
            <ChevronDown className="chev" size={14} aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="topbar-right">
        <span className="user-name">{user.name}</span>
        <span className="role-pill">{t(`roles.${user.role}`)}</span>
        {canImport && (
          <button
            type="button"
            className="tb-primary"
            onClick={() => navigate('/importar')}
            aria-label={t('planilla.button')}
            title={t('planilla.button')}
          >
            <Upload size={14} aria-hidden="true" />
            <span className="btn-txt">{t('planilla.button')}</span>
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={() => setChangingPassword(true)}
          aria-label={t('account.title')}
          title={t('account.title')}
        >
          <KeyRound size={16} />
        </button>
        <button type="button" className="icon-btn" onClick={logout} aria-label={t('app.logout')} title={t('app.logout')}>
          <LogOut size={16} />
        </button>
      </div>
      {changingPassword && <PasswordModal onClose={() => setChangingPassword(false)} />}
    </header>
  )
}
