// Alta (o reinicio de clave) de un usuario de un tenant. Es el único camino hasta que exista SuperAdmin (Fase 7).
// Uso:
//   node scripts/create-user.js --tenant parrilla-ejemplo --email chef@ejemplo.com --name "Ana" --role chef
//   node scripts/create-user.js --tenant parrilla-ejemplo --email caja@ejemplo.com --role cashier --pin 4821 --branch centro
//   node scripts/create-user.js --tenant parrilla-ejemplo --email chef@ejemplo.com --reset     (clave nueva)
//   node scripts/create-user.js --tenant parrilla-ejemplo --email chef@ejemplo.com --deactivate (baja)
// Roles: owner, chef, stockManager, cashier. Sin --password ni --pin se genera una contraseña y se muestra.
// Sin --branch el usuario ve todas las sucursales.
import '../core/registerPlugins.js'
import 'dotenv/config'
import crypto from 'node:crypto'
import { parseArgs } from 'node:util'
import bcrypt from 'bcryptjs'
import { connectDB, disconnectDB } from '../config/db.js'
import { getTenantConfig } from '../core/configEngine.js'
import { ROLES } from '../core/permissions.js'
import { runWithTenant } from '../core/tenantContext.js'
import User from '../models/User.js'

const { values } = parseArgs({
  options: {
    tenant: { type: 'string' },
    email: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string' },
    password: { type: 'string' },
    pin: { type: 'string' },
    branch: { type: 'string', multiple: true },
    reset: { type: 'boolean', default: false },
    deactivate: { type: 'boolean', default: false }
  }
})

try {
  const { tenant, email, role } = values
  if (!tenant || !email) throw new Error('Faltan --tenant y --email')
  if (values.reset && values.deactivate) throw new Error('Elegí --reset o --deactivate, no los dos')
  if (!values.reset && !values.deactivate && !ROLES.includes(role)) throw new Error(`--role tiene que ser uno de: ${ROLES.join(', ')}`)
  if (values.pin && !/^\d{4,8}$/.test(values.pin)) throw new Error('El PIN tiene entre 4 y 8 dígitos')

  await connectDB()
  const config = await getTenantConfig(tenant)
  if (!config) throw new Error(`No existe el tenant activo "${tenant}"`)
  const known = config.branches.map((b) => b.id)
  const branchIds = values.branch ?? []
  const unknown = branchIds.filter((b) => !known.includes(b))
  if (unknown.length) throw new Error(`Sucursales inexistentes: ${unknown.join(', ')} (hay: ${known.join(', ')})`)

  const needsPassword = !values.deactivate && !values.password && !values.pin
  const generated = needsPassword ? crypto.randomBytes(9).toString('base64url') : null
  const password = values.password ?? generated
  const hashes = {
    ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    ...(values.pin ? { pinHash: await bcrypt.hash(values.pin, 10) } : {})
  }

  await runWithTenant(tenant, async () => {
    const existing = await User.findOne({ email: email.toLowerCase() })
    const changing = values.reset || values.deactivate
    if (existing && !changing) throw new Error('Ese correo ya existe en el tenant (usá --reset para cambiar la clave)')
    if (!existing && changing) throw new Error('No existe ese usuario')
    if (existing) {
      existing.set(values.deactivate ? { active: false } : { ...hashes, active: true })
      await existing.save()
      return
    }
    const active = await User.countDocuments({ active: true })
    if (active >= config.limits.users) {
      console.warn(`Aviso: el plan permite ${config.limits.users} usuarios y ya hay ${active} activos.`)
    }
    await User.create({ email, name: values.name ?? email.split('@')[0], role, branchIds, ...hashes })
  })

  const done = values.deactivate ? 'Usuario desactivado' : values.reset ? 'Clave actualizada' : 'Usuario creado'
  console.log(`${done}: ${email} (${tenant})`)
  if (generated) console.log(`Contraseña inicial: ${generated}`)
} catch (err) {
  console.error('Error:', err.issues ? JSON.stringify(err.issues, null, 2) : err.message)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
