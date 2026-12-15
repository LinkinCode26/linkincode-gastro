// Hook: ¿el rol tiene este permiso? (la lista viene calculada por el servidor)
import { useTenantConfig } from './useTenantConfig.js'

export function usePermission(permission) {
  const { permissions } = useTenantConfig()
  return permissions.includes(permission)
}
