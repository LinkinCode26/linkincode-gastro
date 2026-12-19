// Verifica una base restaurada desde un backup (lo corre el workflow restore-test.yml y se puede correr a mano).
// Revisa: que haya una sola base, que cada tenant activo tenga una config válida y al menos un usuario,
// y que el backup no sea viejo (si se pasa BACKUP_NAME con la fecha en el nombre).
// Uso: MONGODB_URI_VERIFY=mongodb://127.0.0.1:27017 BACKUP_NAME=gastro-20261218T061700Z.archive.gz.age node scripts/verify-restore.js
import '../core/registerPlugins.js'
import mongoose from 'mongoose'
import { parseTenantConfig } from '../core/configEngine.js'

const SYSTEM_DBS = new Set(['admin', 'local', 'config'])
const MAX_AGE_HOURS = 36 // el backup es diario: más de un día y medio es que se saltearon uno
const failures = []
const fail = (msg) => failures.push(msg)

try {
  const uri = process.env.MONGODB_URI_VERIFY
  if (!uri) throw new Error('Falta MONGODB_URI_VERIFY')
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
  const client = conn.connection.getClient()
  const { databases } = await client.db().admin().listDatabases()
  const names = databases.map((d) => d.name).filter((n) => !SYSTEM_DBS.has(n))
  if (names.length !== 1) throw new Error(`Se esperaba una base restaurada y hay ${names.length}: ${names.join(', ') || 'ninguna'}`)
  const db = client.db(names[0])
  console.log(`Base restaurada: ${names[0]}`)

  const tenants = await db.collection('tenants').find({ active: true }).toArray()
  if (!tenants.length) fail('No hay tenants activos en el backup')
  for (const t of tenants) {
    try {
      parseTenantConfig(t.config)
    } catch {
      fail(`${t.tenantId}: la configuración no valida con el esquema actual`)
    }
    const users = await db.collection('users').countDocuments({ tenantId: t.tenantId })
    if (!users) fail(`${t.tenantId}: no tiene usuarios`)
    const counts = {}
    for (const { name } of await db.listCollections().toArray()) {
      if (name === 'tenants' || name.startsWith('system.')) continue
      const n = await db.collection(name).countDocuments({ tenantId: t.tenantId })
      if (n) counts[name] = n
    }
    console.log(`- ${t.tenantId}: ${JSON.stringify(counts)}`)
  }

  const m = /gastro-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/.exec(process.env.BACKUP_NAME ?? '')
  if (m) {
    const taken = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])
    const hours = (Date.now() - taken) / 3_600_000
    console.log(`Antigüedad del backup: ${hours.toFixed(1)} h`)
    if (hours > MAX_AGE_HOURS) fail(`El último backup tiene ${hours.toFixed(0)} h (máximo ${MAX_AGE_HOURS} h)`)
  }
} catch (err) {
  fail(err.message)
} finally {
  await mongoose.disconnect()
}

if (failures.length) {
  console.error('RESTAURACIÓN CON PROBLEMAS:\n- ' + failures.join('\n- '))
  process.exitCode = 1
} else {
  console.log('RESTAURACIÓN OK')
}
