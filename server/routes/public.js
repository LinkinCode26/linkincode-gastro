// Endpoints /api/public: antes del login solo se expone marca y sucursales.
import { Router } from 'express'
import { getTenantConfig } from '../core/configEngine.js'
import { demoAccess } from '../services/demo.service.js'

const router = Router()

router.get('/tenant/:slug', async (req, res) => {
  const config = await getTenantConfig(req.params.slug)
  if (!config)
    return res.status(404).json({ code: 'TENANT_NOT_FOUND', message: 'Comercio no encontrado' })
  res.json({
    tenantId: config.tenantId,
    name: config.branding.name,
    logo: config.branding.logo ?? null,
    primaryColor: config.branding.primaryColor,
    branches: config.branches,
    demo: demoAccess(config)
  })
})

export default router
