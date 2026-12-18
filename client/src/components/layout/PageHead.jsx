// Layout: PageHead (título de la pantalla y, debajo, comercio · sucursal · turno)
import { useTenantConfig } from '../../hooks/useTenantConfig.js'

export default function PageHead({ title, children }) {
  const { config, branches, branchId, shift, t } = useTenantConfig()
  const branch = branches.find((b) => b.id === branchId)
  const context = [
    config.branding.name,
    branch && `${t('app.branch')} ${branch.name}`,
    shift && `${t('app.shift')} ${shift}`
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{context}</p>
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  )
}