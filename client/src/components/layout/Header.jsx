// Layout: Header (selector de sucursal y turno, usuario y salida)
import { LogOut } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'

const selectClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function Header() {
  const { user, branches, branchId, setBranchId, shift, setShift, logout, t } = useTenantConfig()
  const shifts = branches.find((b) => b.id === branchId)?.shifts ?? []
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-6 py-3">
      {branches.length > 1 && (
        <label className="flex items-center gap-2 text-sm text-muted">
          {t('app.branch')}
          <select
            className={selectClass}
            value={branchId ?? ''}
            onChange={(e) => setBranchId(e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {shifts.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-muted">
          {t('app.shift')}
          <select
            className={selectClass}
            value={shift ?? ''}
            onChange={(e) => setShift(e.target.value)}
          >
            {shifts.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="ml-auto flex items-center gap-3 text-sm">
        <span className="text-right leading-tight">
          <span className="block font-medium">{user.name}</span>
          <span className="block text-xs text-muted">{t(`roles.${user.role}`)}</span>
        </span>
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-muted hover:text-ink"
        >
          <LogOut size={16} /> {t('app.logout')}
        </button>
      </div>
    </header>
  )
}
