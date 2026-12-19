// Cambia la configuración de un tenant (módulos, columnas de la caja, textos, reglas, sucursales) o lo activa/desactiva.
// El cambio se mezcla en profundidad con la config actual (los arrays se reemplazan enteros) y se valida con el
// esquema v1 antes de guardar. La API lo toma en menos de un minuto (cache de la config).
// Uso:
//   node scripts/update-tenant.js --id parrilla-ejemplo --patch '{"modules":{"flow":true}}'
//   node scripts/update-tenant.js --id parrilla-ejemplo --file cambios.json [--dry-run]
//   node scripts/update-tenant.js --id parrilla-ejemplo --deactivate      (baja: nadie puede ingresar, los datos quedan)
import '../core/registerPlugins.js'
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { connectDB, disconnectDB } from '../config/db.js'
import { buildTenantConfig, invalidateTenantConfig } from '../core/configEngine.js'
import Tenant from '../models/Tenant.js'

const { values } = parseArgs({
  options: {
    id: { type: 'string' },
    patch: { type: 'string' },
    file: { type: 'string' },
    activate: { type: 'boolean', default: false },
    deactivate: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false }
  }
})

try {
  const tenantId = values.id
  if (!tenantId) throw new Error('Falta --id')
  if (values.activate && values.deactivate) throw new Error('Elegí --activate o --deactivate, no los dos')
  if (!values.patch && !values.file && !values.activate && !values.deactivate) {
    throw new Error('Indicá --patch, --file, --activate o --deactivate')
  }
  const raw = values.file ? await readFile(values.file, 'utf8') : values.patch
  const patch = raw ? JSON.parse(raw) : {}
  if (patch.tenantId && patch.tenantId !== tenantId) throw new Error('No se puede cambiar el tenantId')

  await connectDB()
  const doc = await Tenant.findOne({ tenantId }).lean()
  if (!doc) throw new Error(`No existe el tenant "${tenantId}"`)

  const next = buildTenantConfig(doc.config, patch) // mezcla y valida: si algo no cierra, lanza y no se guarda
  const changed = Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(doc.config[k]))
  const update = { config: next, ...(values.activate ? { active: true } : {}), ...(values.deactivate ? { active: false } : {}) }
  console.log(`Secciones de la config que cambian: ${changed.join(', ') || 'ninguna'}`)
  if (values.activate || values.deactivate) console.log(`Estado: ${update.active ? 'activo' : 'dado de baja'}`)
  console.log(
    'Módulos activos:',
    Object.entries(next.modules).filter(([, on]) => on).map(([m]) => m).join(', ') || 'ninguno'
  )

  if (values['dry-run']) console.log('(--dry-run: no se guardó nada)')
  else {
    await Tenant.updateOne({ tenantId }, { $set: update })
    invalidateTenantConfig(tenantId)
    console.log('Guardado.')
  }
} catch (err) {
  console.error('Error:', err.issues ? JSON.stringify(err.issues, null, 2) : err.message)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
