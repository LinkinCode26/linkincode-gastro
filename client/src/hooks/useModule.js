// Hook: ¿el módulo está activo?
import { useTenantConfig } from './useTenantConfig.js'

export function useModule(id) {
  const { config } = useTenantConfig()
  return Boolean(config?.modules?.[id])
}
