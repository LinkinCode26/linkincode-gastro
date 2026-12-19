// Cron: reinicio de datos de los tenants de demo (todas las noches, 04:00 hora de Argentina).
// Cada reinicio borra y vuelve a cargar los datos ficticios: lo que un prospecto haya tocado desaparece.
// Solo toca tenants de demo; resetDemoTenant() lo vuelve a verificar tenant por tenant.
import JobLock from '../models/JobLock.js'
import Tenant from '../models/Tenant.js'
import { isDemoTenant, resetDemoTenant } from '../services/demo.service.js'

export async function runDemoReset(now = new Date(), opts = {}) {
  // Un lock por minuto evita que dos instancias reinicien la demo a la vez.
  if (!(await JobLock.acquire(`demo-reset:${now.toISOString().slice(0, 16)}`, 10 * 60 * 1000))) {
    return { skipped: true, tenants: 0, reset: 0 }
  }
  const candidates = await Tenant.find({ active: true, 'config.plan': 'demo' }).select('tenantId config.plan').lean()
  const demos = candidates.filter(isDemoTenant)
  let reset = 0
  for (const { tenantId } of demos) {
    try {
      await resetDemoTenant(tenantId, { now, ...opts })
      reset++
    } catch (err) {
      console.error(`[demo-reset] falló para ${tenantId}:`, err)
    }
  }
  return { skipped: false, tenants: demos.length, reset }
}
