// Alta de tenant desde plantilla o clonando otro tenant.
// Uso:
//   node scripts/create-tenant.js --id parrilla-ejemplo --name "Parrilla Ejemplo" \
//        --template gama-alta --owner-email dueno@ejemplo.com [--color "#1668E3"] \
//        [--branch centro:Centro:Mañana,Noche] [--owner-password ...]
//   node scripts/create-tenant.js --id otro --name "Otro" --clone parrilla-ejemplo
import '../core/registerPlugins.js'
import 'dotenv/config'
import { parseArgs } from 'node:util'
import { connectDB, disconnectDB } from '../config/db.js'
import { bypassTenantScope } from '../core/tenantContext.js'
import { createTenant } from '../services/tenant.service.js'

const { values } = parseArgs({
  options: {
    id: { type: 'string' },
    name: { type: 'string' },
    template: { type: 'string' },
    clone: { type: 'string' },
    color: { type: 'string' },
    branch: { type: 'string', multiple: true },
    'owner-email': { type: 'string' },
    'owner-name': { type: 'string' },
    'owner-password': { type: 'string' }
  }
})

// --branch id:Nombre[:Turno1,Turno2]
const branches = values.branch?.map((b) => {
  const [id, name, shifts] = b.split(':')
  return { id, name: name ?? id, shifts: shifts ? shifts.split(',') : [] }
})

try {
  if (!values.id || !values.name) throw new Error('Faltan --id y --name')
  await connectDB()
  const { config, owner } = await bypassTenantScope(() =>
    createTenant({
      tenantId: values.id,
      name: values.name,
      template: values.template,
      cloneFrom: values.clone,
      color: values.color,
      branches,
      owner: values['owner-email']
        ? {
            email: values['owner-email'],
            name: values['owner-name'],
            password: values['owner-password']
          }
        : undefined
    })
  )
  console.log(`Tenant creado: ${config.tenantId} (${config.segment})`)
  console.log(
    'Módulos activos:',
    Object.entries(config.modules)
      .filter(([, on]) => on)
      .map(([m]) => m)
      .join(', ') || 'ninguno'
  )
  if (owner) {
    console.log(
      `Dueño: ${owner.email}${owner.generated ? `  contraseña inicial: ${owner.password}` : ''}`
    )
  }
} catch (err) {
  console.error('Error:', err.issues ? JSON.stringify(err.issues, null, 2) : err.message)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
