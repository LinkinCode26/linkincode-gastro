// GastroLoyal: cálculos puros y prueba por HTTP (tarjeta, canje, inactivos, campañas y supresión).
import '../core/registerPlugins.js'
process.env.JWT_SECRET = 'test-secret'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from '../app.js'
import Customer from '../models/Customer.js'
import ErasureRequest from '../models/ErasureRequest.js'
import StampEvent from '../models/StampEvent.js'
import Tenant from '../models/Tenant.js'
import User from '../models/User.js'
import { invalidateTenantConfig } from '../core/configEngine.js'
import { bypassTenantScope, runWithTenant } from '../core/tenantContext.js'
import { createTenant } from '../services/tenant.service.js'
import {
  addBusinessDays,
  applyStamp,
  generateCardCode,
  isInactive,
  monthStart,
  normalizeCode,
  normalizePhone
} from '../services/loyal.service.js'
import { skipWithoutDb } from './helpers/db.js'

const skip = await skipWithoutDb()
const DAY = 24 * 60 * 60 * 1000

// ── Funciones puras ─────────────────────────────────────────────────────────
describe('loyal: cálculos', () => {
  it('normaliza teléfonos argentinos y rechaza lo que no entiende', () => {
    expect(normalizePhone('11 2345-6789')).toBe('5491123456789')
    expect(normalizePhone('+54 9 11 2345 6789')).toBe('5491123456789')
    expect(normalizePhone('54 11 2345 6789')).toBe('5491123456789')
    expect(normalizePhone('011 15 2345-6789')).toBeNull() // con 0 y 15
    expect(normalizePhone('123')).toBeNull()
  })

  it('el código de tarjeta no tiene caracteres ambiguos y se normaliza', () => {
    expect(generateCardCode()).toMatch(/^[A-HJKMNP-Z2-9]{10}$/)
    expect(normalizeCode('abcde-fghjk')).toBe('ABCDEFGHJK')
  })

  it('suma días hábiles salteando fines de semana', () => {
    const wed = new Date('2026-12-16T12:00:00Z')
    expect(addBusinessDays(wed, 5).toISOString()).toBe('2026-12-23T12:00:00.000Z')
    const fri = new Date('2026-12-18T12:00:00Z')
    expect(addBusinessDays(fri, 1).toISOString()).toBe('2026-12-21T12:00:00.000Z')
  })

  it('el mes se corta en hora de Argentina', () => {
    expect(monthStart(new Date('2026-12-16T12:00:00Z')).toISOString()).toBe('2026-12-01T03:00:00.000Z')
    expect(monthStart(new Date('2027-01-01T01:00:00Z')).toISOString()).toBe('2026-12-01T03:00:00.000Z')
  })

  it('inactivo es "más de" N días', () => {
    const now = new Date('2026-12-16T12:00:00Z')
    expect(isInactive(new Date('2026-11-01T12:00:00Z'), 45, now)).toBe(false) // justo 45
    expect(isInactive(new Date('2026-10-31T12:00:00Z'), 45, now)).toBe(true)
  })

  it('el sello que completa la tarjeta suma un premio; el que vuelve de inactivo reactiva', () => {
    const now = new Date('2026-12-16T15:00:00Z')
    const rules = { stampsPerReward: 10, inactiveDays: 45, now }
    const full = { stamps: 9, totalStamps: 20, rewardsAvailable: 0, lastVisitAt: new Date('2026-12-15T15:00:00Z') }
    expect(applyStamp(full, rules)).toMatchObject({
      stamps: 0,
      totalStamps: 21,
      rewardsAvailable: 1,
      earnedReward: true,
      reactivated: false
    })
    const old = { ...full, stamps: 2, lastVisitAt: new Date('2026-10-01T15:00:00Z') }
    expect(applyStamp(old, rules)).toMatchObject({ stamps: 3, earnedReward: false, reactivated: true })
  })
})

// ── API ─────────────────────────────────────────────────────────────────────
let server
let base
const tokens = {}
const call = async (method, path, { token, slug, body } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(slug ? { 'X-Tenant-Slug': slug } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}
const login = async (slug, body) => (await call('POST', '/api/auth/login', { slug, body })).data.token
const caja = () => ({ token: tokens.caja, slug: 'cafe' })
const dueno = () => ({ token: tokens.dueno, slug: 'cafe' })
const tune = async (patch) => {
  await Tenant.updateOne({ tenantId: 'cafe' }, { $set: patch })
  invalidateTenantConfig('cafe')
}

describe.skipIf(skip)('API loyal', () => {
  let ana
  let anaCode
  let carla
  let carlaCode
  let campaignAll

  beforeAll(async () => {
    for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({})
    await Promise.all([Customer.init(), ErasureRequest.init()]) // índices únicos listos
    invalidateTenantConfig()
    await bypassTenantScope(async () => {
      await createTenant({ tenantId: 'cafe', name: 'Café', template: 'cafeteria-delivery', owner: { email: 'dueno@cafe.com', password: 'clave-cafe' } })
      await createTenant({ tenantId: 'cafe2', name: 'Café 2', template: 'cafeteria-delivery', owner: { email: 'dueno@cafe2.com', password: 'clave-cafe2' } })
      await createTenant({ tenantId: 'sin-loyal', name: 'Sin Loyal', template: 'gama-alta', owner: { email: 'dueno@sin.com', password: 'clave-sin' } })
    })
    await runWithTenant('cafe', () =>
      User.create({ email: 'caja@cafe.com', name: 'Caja', role: 'cashier', pinHash: bcrypt.hashSync('1234', 4), branchIds: ['principal'] })
    )
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    tokens.dueno = await login('cafe', { email: 'dueno@cafe.com', password: 'clave-cafe' })
    tokens.caja = await login('cafe', { email: 'caja@cafe.com', pin: '1234' })
    tokens.dueno2 = await login('cafe2', { email: 'dueno@cafe2.com', password: 'clave-cafe2' })
    tokens.sin = await login('sin-loyal', { email: 'dueno@sin.com', password: 'clave-sin' })
  })
  afterAll(async () => {
    server?.close()
    await mongoose.disconnect()
  })

  it('registro, teléfono repetido y tarjeta pública sin login', async () => {
    const reg = await call('POST', '/api/loyal/customers', {
      ...caja(),
      body: { name: 'Ana Pérez', phone: '11 2345-6789', marketingConsent: true }
    })
    expect(reg.status).toBe(201)
    expect(reg.data.customer).toMatchObject({
      name: 'Ana Pérez',
      phone: '5491123456789',
      stamps: 0,
      stampsPerReward: 10,
      marketingOptIn: true
    })
    ana = reg.data.customer.id
    anaCode = reg.data.customer.cardCode
    expect(anaCode).toMatch(/^[A-HJKMNP-Z2-9]{10}$/)

    const dup = await call('POST', '/api/loyal/customers', {
      ...caja(),
      body: { name: 'Otra Ana', phone: '+54 9 11 2345 6789' }
    })
    expect(dup.status).toBe(409)

    const card = await call('GET', `/api/public/loyal/card/${anaCode}`, { slug: 'cafe' })
    expect(card.status).toBe(200)
    expect(card.data).toMatchObject({ code: anaCode, name: 'Ana Pérez', stamps: 0, rewardsAvailable: 0, marketingOptIn: true, erasureRequest: null })
  })

  it('sellos con espera, premio y canje', async () => {
    const stamp = (body) => call('POST', '/api/loyal/stamps', { ...caja(), body })
    const first = await stamp({ code: anaCode })
    expect(first.status).toBe(200)
    expect(first.data.customer.stamps).toBe(1)
    expect((await stamp({ code: anaCode })).status).toBe(409) // doble escaneo

    await tune({ 'config.rules.loyal.stampCooldownMinutes': 0, 'config.rules.loyal.stampsPerReward': 3 })
    expect((await stamp({ customerId: ana })).data.customer.stamps).toBe(2)
    const third = await stamp({ code: anaCode.toLowerCase() })
    expect(third.data).toMatchObject({ earnedReward: true })
    expect(third.data.customer).toMatchObject({ stamps: 0, rewardsAvailable: 1 })

    const redeem = () => call('POST', '/api/loyal/stamps/redeem', { ...caja(), body: { code: anaCode } })
    expect((await redeem()).data.customer).toMatchObject({ rewardsAvailable: 0, rewardsRedeemed: 1 })
    expect((await redeem()).status).toBe(409)
    expect((await stamp({})).status).toBe(400)
    expect((await stamp({ code: 'NOEXISTE12' })).status).toBe(404)
  })

  it('permisos por rol y módulo apagado', async () => {
    expect((await call('GET', '/api/loyal/inactive', caja())).status).toBe(403)
    expect((await call('GET', '/api/loyal/summary', caja())).status).toBe(403)
    expect((await call('DELETE', `/api/loyal/customers/${ana}`, caja())).status).toBe(403)
    expect((await call('GET', '/api/loyal/inactive', dueno())).status).toBe(200)
    expect((await call('GET', '/api/loyal/customers', { token: tokens.sin, slug: 'sin-loyal' })).status).toBe(403)
  })

  it('consentimiento: queda registrado y sin contacto no se puede aceptar', async () => {
    const consent = (granted) =>
      call('POST', `/api/public/loyal/card/${anaCode}/consent`, { slug: 'cafe', body: { granted } })
    expect((await consent(false)).data.marketingOptIn).toBe(false)
    expect((await consent(true)).data.marketingOptIn).toBe(true)
    const doc = await runWithTenant('cafe', () => Customer.findById(ana).lean())
    expect(doc.consentLog.map((c) => [c.granted, c.source])).toEqual([[true, 'counter'], [false, 'card'], [true, 'card']])

    const bruno = await call('POST', '/api/loyal/customers', { ...caja(), body: { name: 'Bruno' } })
    const res = await call('POST', `/api/public/loyal/card/${bruno.data.customer.cardCode}/consent`, {
      slug: 'cafe',
      body: { granted: true }
    })
    expect(res.status).toBe(422)
  })

  it('inactivos, campaña solo con opt-in y reactivación', async () => {
    const reg = await call('POST', '/api/loyal/customers', {
      ...caja(),
      body: { name: 'Carla', phone: '11 5555-0001', marketingConsent: true }
    })
    carla = reg.data.customer.id
    carlaCode = reg.data.customer.cardCode
    await runWithTenant('cafe', () =>
      Customer.updateOne({ _id: carla }, { $set: { lastVisitAt: new Date(Date.now() - 60 * DAY) } })
    )

    const inactive = await call('GET', '/api/loyal/inactive', dueno())
    expect(inactive.data.items.map((i) => i.name)).toEqual(['Carla'])
    expect(inactive.data).toMatchObject({ total: 1, withConsent: 1 })

    const camp = await call('POST', '/api/loyal/campaigns', {
      ...dueno(),
      body: { name: 'Volvé', channel: 'whatsapp', audience: 'inactive', message: 'Hola {nombre}, te extrañamos' }
    })
    expect(camp.status).toBe(201)
    expect(camp.data).toMatchObject({ total: 1, sent: 0 })
    const det = await call('GET', `/api/loyal/campaigns/${camp.data.id}`, dueno())
    expect(det.data.recipients[0]).toMatchObject({ name: 'Carla', phone: '5491155550001', excluded: false })
    expect((await call('POST', `/api/loyal/campaigns/${camp.data.id}/sent/${carla}`, dueno())).status).toBe(200)
    expect((await call('GET', `/api/loyal/campaigns/${camp.data.id}`, dueno())).data.sent).toBe(1)

    const back = await call('POST', '/api/loyal/stamps', { ...caja(), body: { customerId: carla } })
    expect(back.data).toMatchObject({ reactivated: true })

    const summary = await call('GET', '/api/loyal/summary', dueno())
    expect(summary.data).toMatchObject({
      customers: 3,
      optedIn: 2,
      inactive: 0,
      reactivated: 1,
      reactivationGoal: 40,
      stamps: 4,
      redeems: 1
    })
  })

  it('la baja se respeta al enviar y no hay campañas sin destinatarios', async () => {
    const all = await call('POST', '/api/loyal/campaigns', {
      ...dueno(),
      body: { name: 'Todos', channel: 'whatsapp', audience: 'all', message: 'Hay novedades en la carta' }
    })
    expect(all.data.total).toBe(2) // Ana y Carla; Bruno no aceptó
    campaignAll = all.data.id

    await call('POST', `/api/public/loyal/card/${carlaCode}/consent`, { slug: 'cafe', body: { granted: false } })
    const det = await call('GET', `/api/loyal/campaigns/${campaignAll}`, dueno())
    const excluded = det.data.recipients.find((r) => r.excluded)
    expect(excluded.customerId).toBe(carla)
    expect(excluded).not.toHaveProperty('phone')

    const none = await call('POST', '/api/loyal/campaigns', {
      ...dueno(),
      body: { name: 'Premios', channel: 'whatsapp', audience: 'rewardPending', message: 'Tenés un premio' }
    })
    expect(none.status).toBe(422)
  })

  it('supresión: pedido con plazo de 5 días hábiles, borrado completo y eventos sin datos', async () => {
    const asked = await call('POST', `/api/public/loyal/card/${anaCode}/erasure`, {
      slug: 'cafe',
      body: { note: 'Quiero que borren mis datos' }
    })
    expect(asked.status).toBe(201)
    const { receivedAt, dueAt } = asked.data.erasureRequest
    const gap = new Date(dueAt) - new Date(receivedAt)
    expect(gap).toBeGreaterThanOrEqual(5 * DAY)
    expect(gap).toBeLessThanOrEqual(7 * DAY)
    const again = await call('POST', `/api/public/loyal/card/${anaCode}/erasure`, { slug: 'cafe', body: {} })
    expect(again.data.erasureRequest.dueAt).toBe(dueAt) // no se duplica

    const open = await call('GET', '/api/loyal/requests?status=open', dueno())
    expect(open.data.items).toHaveLength(1)
    expect(open.data.items[0]).toMatchObject({ overdue: false, customer: { name: 'Ana Pérez' } })

    expect((await call('DELETE', `/api/loyal/customers/${ana}`, dueno())).status).toBe(200)
    expect((await call('GET', `/api/public/loyal/card/${anaCode}`, { slug: 'cafe' })).status).toBe(404)
    expect(await runWithTenant('cafe', () => Customer.countDocuments({ _id: ana }))).toBe(0)

    const request = await runWithTenant('cafe', () => ErasureRequest.findOne({ customerId: ana }).lean())
    expect(request.status).toBe('done')
    expect(request.note).toBeUndefined() // el texto del cliente también se borra

    const det = await call('GET', `/api/loyal/campaigns/${campaignAll}`, dueno())
    expect(det.data.recipients.map((r) => r.customerId)).toEqual([carla]) // Ana salió de las campañas
    expect(await runWithTenant('cafe', () => StampEvent.countDocuments({ customerId: ana }))).toBeGreaterThan(0)
  })

  it('un código de un comercio no abre la tarjeta en otro', async () => {
    const dario = await call('POST', '/api/loyal/customers', {
      token: tokens.dueno2,
      slug: 'cafe2',
      body: { name: 'Darío' }
    })
    const code = dario.data.customer.cardCode
    expect((await call('GET', `/api/public/loyal/card/${code}`, { slug: 'cafe2' })).status).toBe(200)
    expect((await call('GET', `/api/public/loyal/card/${code}`, { slug: 'cafe' })).status).toBe(404)
    expect((await call('GET', `/api/public/loyal/card/${carlaCode}`, { slug: 'cafe2' })).status).toBe(404)
    expect((await call('GET', `/api/public/loyal/card/${code}`)).status).toBe(404) // sin tenant
  })
})