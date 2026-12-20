// Endpoints /api/settings: ajustes del comercio que cambia el dueño (config:write)
import { Router } from 'express'
import { z } from 'zod'
import AuditLog from '../models/AuditLog.js'
import { requirePermission } from '../middlewares/rbac.js'
import { updateTenantSettings } from '../services/tenant.service.js'

const router = Router()

// Solo lo que se puede tocar desde la pantalla; cualquier otra clave se rechaza o se descarta.
const patchBody = z
  .object({
    modules: z.object({ margin: z.boolean(), flow: z.boolean(), loyal: z.boolean() }).partial(),
    rules: z
      .object({
        margin: z.object({ targetMargin: z.number().min(40).max(85) }).partial(),
        flow: z.object({ wasteAlertKg: z.number().min(0.5).max(1000) }).partial(),
        loyal: z
          .object({
            inactiveDays: z.number().int().min(7).max(180),
            stampsPerReward: z.number().int().min(4).max(15)
          })
          .partial()
      })
      .partial()
  })
  .partial()
  .strict()

router.patch('/', requirePermission('config:write'), async (req, res) => {
  const patch = patchBody.parse(req.body)
  const { config, tenantId } = req.tenant

  if (patch.modules) {
    if (config.plan !== 'demo') {
      return res
        .status(403)
        .json({ code: 'MODULES_LOCKED', message: 'Los módulos los activa Linkincode según tu suscripción' })
    }
    if (!Object.values({ ...config.modules, ...patch.modules }).some(Boolean)) {
      return res.status(422).json({ code: 'INVALID', message: 'Dejá al menos un módulo activo' })
    }
  }

  const next = await updateTenantSettings(tenantId, patch)
  if (!next) return res.status(404).json({ code: 'TENANT_NOT_FOUND', message: 'Comercio no encontrado' })
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'settings.update',
    entity: 'Tenant',
    entityId: tenantId,
    meta: patch
  })
  res.json({ config: next })
})

export default router