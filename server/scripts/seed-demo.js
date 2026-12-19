// Crea (o reinicia) los tenants de demo con datos ficticios (ROADMAP Fase 5).
// Uso:
//   node scripts/seed-demo.js                  crea los que faltan; los que ya existen se dejan como están
//   node scripts/seed-demo.js --reset          además reinicia los datos de los que ya existen
//   node scripts/seed-demo.js --only demogastro
// Solo toca tenants de demo (plan "demo" e id que empiece con "demo").
import '../core/registerPlugins.js'
import 'dotenv/config'
import { parseArgs } from 'node:util'
import { connectDB, disconnectDB } from '../config/db.js'
import Tenant from '../models/Tenant.js'
import {
  DEMO_PASSWORD,
  DEMO_PIN,
  DEMO_TENANTS,
  createDemoTenant,
  demoEmail,
  resetDemoTenant
} from '../services/demo.service.js'

const { values } = parseArgs({
  options: { only: { type: 'string' }, reset: { type: 'boolean', default: false } }
})

try {
  const specs = values.only ? DEMO_TENANTS.filter((s) => s.tenantId === values.only) : DEMO_TENANTS
  if (!specs.length) {
    throw new Error(`No existe la demo "${values.only}". Disponibles: ${DEMO_TENANTS.map((s) => s.tenantId).join(', ')}`)
  }
  await connectDB()
  for (const spec of specs) {
    const exists = await Tenant.exists({ tenantId: spec.tenantId })
    let summary
    if (!exists) summary = await createDemoTenant(spec)
    else if (values.reset) summary = await resetDemoTenant(spec.tenantId)
    else {
      console.log(`- ${spec.tenantId}: ya existe (usá --reset para reiniciar sus datos)`)
      continue
    }
    console.log(`- ${spec.tenantId}: ${exists ? 'reiniciado' : 'creado'}`, JSON.stringify(summary))
    console.log(`    dueño:    ${demoEmail(spec.tenantId, 'dueno')} / ${DEMO_PASSWORD}`)
    console.log(`    cajero:   ${demoEmail(spec.tenantId, 'caja')} / PIN ${DEMO_PIN}`)
  }
} catch (err) {
  console.error('Error:', err.issues ? JSON.stringify(err.issues, null, 2) : err.message)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
