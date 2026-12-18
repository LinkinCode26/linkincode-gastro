// Resumen general: tendencia del food cost (pura) y /api/dashboard por HTTP.
import '../core/registerPlugins.js'
process.env.JWT_SECRET = 'test-secret'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from '../app.js'
import User from '../models/User.js'
import { marginSettingsSchema } from '../core/configSchemas.js'
import { invalidateTenantConfig } from '../core/configEngine.js'
import { bypassTenantScope, runWithTenant } from '../core/tenantContext.js'
import { createTenant } from '../services/tenant.service.js'
import { buildFoodCostTrend, buildSimulation } from '../services/margin.service.js'
import { skipWithoutDb } from './helpers/db.js'

const skip = await skipWithoutDb()
const DAY = 24 * 60 * 60 * 1000

// ── Funciones puras ─────────────────────────────────────────────────────────
const ingredients = new Map([['bife', { _id: 'bife', name: 'Bife', baseUnit: 'g', unitCost: 13, yield: 1 }]])
const recipe = { _id: 'r1', name: 'Bife', salePrice: 9000, items: [{ ingredientId: 'bife', quantity: 250 }] }

describe('resumen: cálculos', () => {
  it('la tendencia usa el último costo conocido en cada fecha y deja null si todavía no hay precio', () => {
    const snapshots = [
      { ingredientId: 'bife', unitCost: 10, effectiveAt: new Date('2026-12-01T03:00:00Z') },
      { ingredientId: 'bife', unitCost: 13, effectiveAt: new Date('2026-12-10T03:00:00Z') }
    ]
    const dates = ['2026-11-30T12:00:00Z', '2026-12-05T12:00:00Z', '2026-12-15T12:00:00Z'].map((d) => new Date(d))
    const trend = buildFoodCostTrend([recipe], ingredients, snapshots, dates)
    expect(trend.map((p) => p.foodCost)).toEqual([null, 27.78, 36.11])
  })

  it('la simulación elige el insumo que más pesa y recalcula el food cost', () => {
    const margin = marginSettingsSchema.parse({})
    expect(buildSimulation([recipe], ingredients, margin, 10)).toEqual({
      ingredientId: 'bife',
      name: 'Bife',
      percent: 10,
      dishes: 1,
      from: 36.11,
      to: 39.72
    })
  })
})

// ── API ─────────────────────────────────────────────────────────────────────
let server
let base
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
// dd/mm/aaaa en hora de Argentina, `n` días atrás
const ar = (n) => {
  const d = new Date(Date.now() - n * DAY - 3 * 60 * 60 * 1000)
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`
}
const compras = (daysAgo, costo) =>
  `fecha;proveedor;insumo;cantidad;unidad;costo unitario\n${ar(daysAgo)};Carnes SA;Bife;10;kg;${costo}`

describe.skipIf(skip)('API dashboard', () => {
  const tokens = {}
  const res = () => ({ token: tokens.res, slug: 'resumen' })

  beforeAll(async () => {
    for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({})
    invalidateTenantConfig()
    await bypassTenantScope(async () => {
      await createTenant({ tenantId: 'resumen', name: 'Resumen', template: 'gama-alta', owner: { email: 'dueno@res.com', password: 'clave-res' } })
      await createTenant({ tenantId: 'solo-loyal', name: 'Solo Loyal', template: 'cafeteria-delivery', owner: { email: 'dueno@sl.com', password: 'clave-sl' } })
    })
    await runWithTenant('solo-loyal', () =>
      User.create({ email: 'caja@sl.com', name: 'Caja', role: 'cashier', pinHash: bcrypt.hashSync('1234', 4), branchIds: ['principal'] })
    )
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    tokens.res = await login('resumen', { email: 'dueno@res.com', password: 'clave-res' })
    tokens.sl = await login('solo-loyal', { email: 'dueno@sl.com', password: 'clave-sl' })
    tokens.caja = await login('solo-loyal', { email: 'caja@sl.com', pin: '1234' })
  })
  afterAll(async () => {
    server?.close()
    await mongoose.disconnect()
  })

  it('sin sesión responde 401', async () => {
    expect((await call('GET', '/api/dashboard', { slug: 'resumen' })).status).toBe(401)
  })

  it('margin: KPIs, tendencia, alertas y simulación desde el historial de precios', async () => {
    const import_ = (type, content) => call('POST', `/api/import/${type}/confirm`, { ...res(), body: { content } })
    expect((await import_('purchases', compras(100, '10.000'))).status).toBe(200)
    expect((await import_('purchases', compras(10, '13.000'))).status).toBe(200)
    expect((await import_('recipes', 'plato;precio venta;insumo;cantidad;unidad\nBife;9000;Bife;250;g')).status).toBe(200)

    const d = await call('GET', '/api/dashboard', res())
    expect(d.status).toBe(200)
    expect(Object.keys(d.data.modules).sort()).toEqual(['flow', 'margin']) // gama-alta: sin Loyal
    const m = d.data.modules.margin
    expect(m).toMatchObject({ totalDishes: 1, evaluated: 1, foodCost: 36.11, margin: 63.89, atRisk: 0 })
    expect(m.worst).toMatchObject({ name: 'Bife', status: 'tight' })
    expect(m.trend.map((p) => p.foodCost)).toEqual([null, null, 27.78, 27.78, 27.78, 36.11])
    expect(m.dishes[0]).toMatchObject({ name: 'Bife', cost: 3250 })
    expect(m.priceIncreases[0]).toMatchObject({ name: 'Bife', percent: 30, dishes: 1 })
    expect(m.simulation).toMatchObject({ name: 'Bife', percent: 15, dishes: 1, from: 36.11, to: 41.53 })
  })

  it('flow: sin conteos avisa; con un conteo y una merma publica los números', async () => {
    const before = await call('GET', '/api/dashboard', res())
    expect(before.data.modules.flow).toMatchObject({ hasCount: false, shortageCost: null, shortages: [] })

    const bifeId = (await call('GET', '/api/catalog/ingredients', res())).data.items.find((i) => i.name === 'Bife')._id
    const count = await call('POST', '/api/flow/counts', {
      ...res(),
      body: { countedAt: new Date(Date.now() - DAY).toISOString(), lines: [{ ingredientId: bifeId, quantity: 8000 }] }
    })
    expect(count.status).toBe(201)
    const waste = await call('POST', '/api/flow/waste', {
      ...res(),
      body: { ingredientId: bifeId, quantity: 500, type: 'vencimiento' }
    })
    expect(waste.status).toBe(201)

    const after = (await call('GET', '/api/dashboard', res())).data.modules.flow
    expect(after).toMatchObject({ hasCount: true, shortageCost: 0, shortages: [] })
    expect(after.waste).toMatchObject({ days: 30, mermaCost: 6500, heavyDays: 0 })
  })

  it('una sucursal que no existe cae a la primera permitida', async () => {
    const d = await call('GET', '/api/dashboard?branchId=otra', res())
    expect(d.status).toBe(200)
    expect(d.data.branchId).toBe('principal')
  })

  it('solo se publican los módulos activos y legibles para el rol', async () => {
    const dueno = await call('GET', '/api/dashboard', { token: tokens.sl, slug: 'solo-loyal' })
    expect(Object.keys(dueno.data.modules)).toEqual(['loyal'])
    expect(dueno.data.modules.loyal).toMatchObject({ customers: 0, reactivationGoal: 40 })

    const caja = await call('GET', '/api/dashboard', { token: tokens.caja, slug: 'solo-loyal' })
    expect(caja.data.modules).toEqual({}) // el cajero no tiene loyal:campaign
  })
})