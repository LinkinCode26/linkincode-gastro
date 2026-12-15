// Hook: acceso a la config del tenant
import { useContext } from 'react'
import { TenantConfigContext } from '../context/TenantConfigContext.jsx'

export function useTenantConfig() {
  const ctx = useContext(TenantConfigContext)
  if (!ctx) throw new Error('useTenantConfig debe usarse dentro de <TenantConfigProvider>')
  return ctx
}
