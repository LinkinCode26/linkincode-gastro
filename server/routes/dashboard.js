// Endpoint /api/dashboard: resumen general. Junta lo que cada módulo activo publica en su
// manifiesto (ADR 0002), solo para los módulos que el rol puede leer. Un módulo que falla
// no tira abajo al resto.
import { Router } from 'express'
import { z } from 'zod'
import { manifests } from '../core/moduleRegistry.js'
import { hasPermission } from '../core/permissions.js'

const router = Router()
const query = z.object({ branchId: z.string().optional() })

router.get('/', async (req, res) => {
  const { branchId: requested } = query.parse(req.query)
  const { config } = req.tenant
  const allowed = req.auth.branchIds.length
    ? config.branches.filter((b) => req.auth.branchIds.includes(b.id))
    : config.branches
  // Si la sucursal pedida no existe o no está permitida, se usa la primera permitida.
  const branch = allowed.find((b) => b.id === requested) ?? allowed[0] ?? null

  const widgets = manifests.filter(
    (m) => m.dashboard && config.modules[m.id] && hasPermission(req.auth.role, m.dashboard.permission)
  )
  const entries = await Promise.all(
    widgets.map(async (m) => {
      try {
        return [m.id, await m.dashboard.handler({ config, branchId: branch?.id ?? null, auth: req.auth })]
      } catch (err) {
        console.error(`[dashboard] ${m.id} falló:`, err)
        return [m.id, { error: true }]
      }
    })
  )
  res.json({ branchId: branch?.id ?? null, modules: Object.fromEntries(entries) })
})

export default router