// Alta de tenants: desde plantilla o clonando otro tenant (ADR 0003).
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import Tenant from '../models/Tenant.js'
import User from '../models/User.js'
import { buildTenantConfig, invalidateTenantConfig, loadTemplate } from '../core/configEngine.js'
import { bypassTenantScope, runWithTenant } from '../core/tenantContext.js'

/**
 * @param {object} p
 * @param {string} p.tenantId  slug de acceso
 * @param {string} p.name      nombre comercial
 * @param {string} [p.template]  plantilla de server/config/templates
 * @param {string} [p.cloneFrom] tenantId a clonar (config, sin datos)
 * @param {string} [p.color]   color de marca
 * @param {{id:string,name:string,shifts?:string[]}[]} [p.branches]
 * @param {{email:string,name?:string,password?:string}} [p.owner]
 */
export async function createTenant({
  tenantId,
  name,
  template,
  cloneFrom,
  color,
  branches,
  owner,
  plan,
  modules,
  limits
}) {
  if (!template && !cloneFrom) throw new Error('Indicá una plantilla o un tenant a clonar')

  let base
  if (cloneFrom) {
    const source = await bypassTenantScope(() => Tenant.findOne({ tenantId: cloneFrom }).lean())
    if (!source) throw new Error(`No existe el tenant a clonar: ${cloneFrom}`)
    base = source.config
  } else {
    base = await loadTemplate(template)
  }

  const overrides = {
    tenantId,
    branding: { name, ...(color ? { primaryColor: color } : {}) },
    ...(branches ? { branches } : {}),
    ...(plan ? { plan } : {}),
    ...(modules ? { modules } : {}),
    ...(limits ? { limits } : {})    
  }
  if (!base.branches && !branches) {
    overrides.branches = [{ id: 'principal', name: 'Principal', shifts: [] }]
  }
  const config = buildTenantConfig(base, overrides)

  if (await Tenant.exists({ tenantId })) throw new Error(`Ya existe el tenant "${tenantId}"`)
  await Tenant.create({ tenantId, config })
  invalidateTenantConfig(tenantId)

  let ownerInfo = null
  if (owner?.email) {
    const password = owner.password ?? crypto.randomBytes(9).toString('base64url')
    await runWithTenant(tenantId, () =>
      User.create({
        email: owner.email,
        name: owner.name ?? 'Dueño',
        role: 'owner',
        passwordHash: bcrypt.hashSync(password, 10),
        branchIds: [] // vacío = todas, incluidas las que se agreguen después
      })
    )
    ownerInfo = { email: owner.email, password, generated: !owner.password }
  }
  return { config, owner: ownerInfo }
}

/** Cambia módulos o reglas de un tenant activo. Se valida con el esquema v1 antes de guardar. */
export async function updateTenantSettings(tenantId, patch) {
  const doc = await Tenant.findOne({ tenantId, active: true }).lean()
  if (!doc) return null
  const config = buildTenantConfig(doc.config, patch)
  await Tenant.updateOne({ tenantId }, { $set: { config } })
  invalidateTenantConfig(tenantId)
  return config
}