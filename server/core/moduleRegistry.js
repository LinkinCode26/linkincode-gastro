// Monta rutas y jobs de los módulos (ADR 0002). Las rutas se montan todas al iniciar;
// requireModule(id) decide por tenant. Cada job se programa una vez y recorre solo
// los tenants con el módulo activo, cada uno en su contexto.
import cron from 'node-cron'
import margin from './modules/margin.manifest.js'
import flow from './modules/flow.manifest.js'
import loyal from './modules/loyal.manifest.js'
import { ALL_PERMISSIONS } from './permissions.js'
import { getTenantConfig } from './configEngine.js'
import { runWithTenant } from './tenantContext.js'
import { protect } from '../middlewares/auth.js'
import { tenantScope } from '../middlewares/tenantScope.js'
import { requireModule } from '../middlewares/rbac.js'
import Tenant from '../models/Tenant.js'
import JobLock from '../models/JobLock.js'
import { runDemoReset } from '../jobs/demoReset.js'

export const manifests = [margin, flow, loyal]
/** Jobs que no son de un módulo: corren una vez para todo el sistema. */
export const coreJobs = [{ name: 'demo-reset', cron: '0 4 * * *', handler: () => runDemoReset() }]
const TIMEZONE = 'America/Argentina/Buenos_Aires'

/** Falla al iniciar si un manifiesto está mal armado. */
export function validateManifests(list = manifests) {
  const ids = new Set()
  const paths = new Set()
  for (const m of list) {
    if (!m.id || !m.basePath || !m.routes) throw new Error(`Manifiesto incompleto: ${m.id ?? '?'}`)
    if (ids.has(m.id) || paths.has(m.basePath)) throw new Error(`Manifiesto duplicado: ${m.id}`)
    ids.add(m.id)
    paths.add(m.basePath)
    for (const p of m.permissions ?? []) {
      if (!ALL_PERMISSIONS.includes(p))
        throw new Error(`${m.id}: el permiso ${p} no está en la matriz de roles`)
    }
    if (m.dashboard && !ALL_PERMISSIONS.includes(m.dashboard.permission)) {
      throw new Error(`${m.id}: el permiso ${m.dashboard.permission} del resumen no está en la matriz de roles`)
    }
  }
}

export function mountModules(app, list = manifests) {
  validateManifests(list)
  for (const m of list) {
    app.use(m.basePath, protect, tenantScope, requireModule(m.id), m.routes)
  }
}

/** Corre un job para todos los tenants activos con el módulo. Un lock evita duplicados entre instancias. */
export async function runJob(manifest, job, now = new Date()) {
  const slot = `${job.name}:${now.toISOString().slice(0, 16)}`
  if (!(await JobLock.acquire(slot, 10 * 60 * 1000))) return { skipped: true, tenants: 0 }
  const tenants = await Tenant.find({ active: true, [`config.modules.${manifest.id}`]: true })
    .select('tenantId')
    .lean()
  for (const { tenantId } of tenants) {
    try {
      const config = await getTenantConfig(tenantId)
      if (config) await runWithTenant(tenantId, () => job.handler({ tenantId, config }))
    } catch (err) {
      console.error(`[job ${job.name}] falló para ${tenantId}:`, err)
    }
  }
  return { skipped: false, tenants: tenants.length }
}

export function scheduleJobs(list = manifests, core = coreJobs) {
  for (const job of core) {
    cron.schedule(
      job.cron,
      () => job.handler().catch((e) => console.error(`[job ${job.name}]`, e)),
      { name: job.name, timezone: TIMEZONE }
    )
  }
  for (const m of list) {
    for (const job of m.jobs ?? []) {
      cron.schedule(
        job.cron,
        () => runJob(m, job).catch((e) => console.error(`[job ${job.name}]`, e)),
        {
          name: job.name,
          timezone: TIMEZONE
        }
      )
    }
  }
}
