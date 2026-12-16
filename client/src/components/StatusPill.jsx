// Estado de un plato (los colores de estado no cambian con la marca)
import { useTenantConfig } from '../hooks/useTenantConfig.js'

const STYLES = {
  healthy: 'bg-ok/10 text-ok',
  tight: 'bg-warn/10 text-warn',
  review: 'bg-danger/10 text-danger',
  critical: 'bg-danger text-white'
}

export default function StatusPill({ status, issue }) {
  const { t } = useTenantConfig()
  if (!status) {
    return (
      <span className="rounded-pill bg-canvas px-2 py-0.5 text-xs text-muted">
        {t(`margin.issue.${issue ?? 'missingCost'}`)}
      </span>
    )
  }
  return (
    <span className={`rounded-pill px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {t(`estados.${status}`)}
    </span>
  )
}