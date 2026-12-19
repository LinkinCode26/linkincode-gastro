// Reporte para facturar a mano: un renglón por comercio activo (sin demos), listo para abrir en Excel.
// Uso: node scripts/billing-report.js [--include-demo] > facturacion-2026-12.csv
import '../core/registerPlugins.js'
import 'dotenv/config'
import { parseArgs } from 'node:util'
import { connectDB, disconnectDB } from '../config/db.js'
import { parseTenantConfig } from '../core/configEngine.js'
import { runWithTenant } from '../core/tenantContext.js'
import Customer from '../models/Customer.js'
import Tenant from '../models/Tenant.js'
import User from '../models/User.js'

const { values } = parseArgs({ options: { 'include-demo': { type: 'boolean', default: false } } })
const AR_TZ = 'America/Argentina/Buenos_Aires'
const day = (d) => (d ? new Date(d).toLocaleDateString('sv-SE', { timeZone: AR_TZ }) : '') // aaaa-mm-dd
const cell = (v) => {
  const s = String(v ?? '')
  return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

try {
  await connectDB()
  const tenants = await Tenant.find({ active: true }).sort({ tenantId: 1 }).lean()
  const header = ['Comercio', 'Slug', 'Segmento', 'Plan', 'Margin', 'Flow', 'Loyal', 'Sucursales', 'Usuarios activos', 'Clientes con tarjeta', 'Último ingreso', 'Alta']
  const lines = [header]
  for (const t of tenants) {
    if (t.config?.plan === 'demo' && !values['include-demo']) continue
    const config = parseTenantConfig(t.config)
    const { users, last, customers } = await runWithTenant(t.tenantId, async () => ({
      users: await User.countDocuments({ active: true }),
      last: await User.findOne().sort({ lastLoginAt: -1 }).select('lastLoginAt').lean(),
      customers: config.modules.loyal ? await Customer.countDocuments() : null
    }))
    const yn = (on) => (on ? 'Sí' : 'No')
    lines.push([
      config.branding.name,
      t.tenantId,
      config.segment,
      config.plan,
      yn(config.modules.margin),
      yn(config.modules.flow),
      yn(config.modules.loyal),
      config.branches.length,
      users,
      customers ?? '',
      day(last?.lastLoginAt),
      day(t.createdAt)
    ])
  }
  console.log('\uFEFF' + lines.map((l) => l.map(cell).join(';')).join('\n'))
  console.error(`${lines.length - 1} comercios en el reporte`)
} catch (err) {
  console.error('Error:', err.message)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
