// RBAC por permisos y módulo activo
import { hasPermission } from '../core/permissions.js'

/** Exige todos los permisos indicados. */
export const requirePermission =
  (...permissions) =>
  (req, res, next) => {
    if (permissions.every((p) => hasPermission(req.auth?.role, p))) return next()
    res.status(403).json({ code: 'FORBIDDEN', message: 'No tenés permiso para esto' })
  }

/** 403 si el tenant de la petición no tiene el módulo activo (ADR 0002). */
export const requireModule = (id) => (req, res, next) => {
  if (req.tenant?.config.modules[id]) return next()
  res.status(403).json({ code: 'MODULE_DISABLED', message: 'Este módulo no está activo' })
}
