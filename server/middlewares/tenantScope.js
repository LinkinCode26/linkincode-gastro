// Resuelve el tenant y abre tenantContext (ADR 0001).
import { getTenantConfig } from '../core/configEngine.js'
import { runWithTenant } from '../core/tenantContext.js'

/** Después de protect: el header X-Tenant-Slug tiene que coincidir con el tenant del JWT. */
export async function tenantScope(req, res, next) {
  const slug = req.get('X-Tenant-Slug')
  if (!slug || slug !== req.auth.tenantId) {
    return res.status(403).json({ code: 'TENANT_MISMATCH', message: 'Acceso denegado' })
  }
  const config = await getTenantConfig(slug)
  if (!config) return res.status(403).json({ code: 'TENANT_INACTIVE', message: 'Acceso denegado' })
  req.tenant = { tenantId: slug, config }
  return runWithTenant(slug, () => next())
}

/** Antes del login (no hay JWT): el tenant sale del header, solo para el login. */
export async function tenantFromHeader(req, res, next) {
  const slug = req.get('X-Tenant-Slug')
  const config = slug ? await getTenantConfig(slug) : null
  if (!config)
    return res.status(404).json({ code: 'TENANT_NOT_FOUND', message: 'Comercio no encontrado' })
  req.tenant = { tenantId: slug, config }
  return runWithTenant(slug, () => next())
}
