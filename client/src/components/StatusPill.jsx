// Estado de un plato (los colores de estado no cambian con la marca)
import { useTenantConfig } from '../hooks/useTenantConfig.js'

const STYLES = {
  healthy: 'bg-ok-soft text-ok',
  tight: 'bg-warn-soft text-warn',
  review: 'bg-risk-soft text-risk',
  critical: 'bg-danger-soft text-danger'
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
    <span className={`rounded-pill px-2.5 py-1 text-[11.3px] font-semibold whitespace-nowrap ${STYLES[status]}`}>
      {t(`estados.${status}`)}
    </span>
  )
}