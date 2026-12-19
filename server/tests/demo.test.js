// Fase 5: datos de demo, reinicio nocturno y las 7 combinaciones de módulos.
import '../core/registerPlugins.js'
process.env.JWT_SECRET = 'test-secret'
import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from '../app.js'
import Customer from '../models/Customer.js'
import JobLock from '../models/JobLock.js'
import User from '../models/User.js'
import { runDemoReset } from '../jobs/demoReset.js'
import { invalidateTenantConfig } from '../core/configEngine.js'
import { bypassTenantScope, runWithTenant } from '../core/tenantContext.js'
import {
  DEMO_MODELS,
  DEMO_PASSWORD,
  DEMO_PIN,
  DEMO_TENANTS,
  createDemoTenant,
  demoEmail,
  resetDemoTenant
} from '../services/demo.service.js'
import { createTenant } from '../services/tenant.service.js'
import { skipWithoutDb } from './helpers/db.js'
import { isTenantExempt } from '../core/tenantPlugin.js'

const skip = await skipWithoutDb()
const ROUNDS = { bcryptRounds: 4 }
const MODULES = ['margin', 'flow', 'loyal']
// Las 7 combinaciones posibles (al menos un módulo activo)
const COMBOS = Array.from({ length: 7 }, (_, i) => i + 1).map((mask) => ({
  id: MODULES.filter((_, bit) => mask & (1 << bit)).join('-'),
  modules: Object.fromEntries(MODULES.map((m, bit) => [m, Boolean(mask & (1 << bit))]))
}))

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
const login = async (slug, body) => (await call('POST', '/api/auth/login', { slug, body })).data?.token
const owner = async (slug) => ({ slug, token: await login(slug, { email: demoEmail(slug, 'dueno'), password: DEMO_PASSWORD }) })

describe.skipIf(skip)('Fase 5: demo', () => {
  beforeAll(async () => {
    for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({})
    invalidateTenantConfig()
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
  })
  afterAll(async () => {
    server?.close()
    await mongoose.disconnect()
  })

  describe('las 7 combinaciones de módulos', () => {
    const sessions = {}
    beforeAll(async () => {
      for (const { id, modules } of COMBOS) {
        await createDemoTenant({ tenantId: `demo-${id}`, name: `Demo ${id}`, template: 'gama-alta', modules }, ROUNDS)
        sessions[id] = await owner(`demo-${id}`)
      }
    })

    it.each(COMBOS)('$id', async ({ id, modules }) => {
      const s = sessions[id]
      const status = (on) => (on ? 200 : 403)
      expect((await call('GET', '/api/margin/summary', s)).status).toBe(status(modules.margin))
      expect((await call('GET', '/api/flow/variance', s)).status).toBe(status(modules.flow))
      expect((await call('GET', '/api/loyal/summary', s)).status).toBe(status(modules.loyal))

      const dash = await call('GET', '/api/dashboard', s)
      expect(Object.keys(dash.data.modules).sort()).toEqual(MODULES.filter((m) => modules[m]).sort())
      for (const m of Object.values(dash.data.modules)) expect(m.error).toBeUndefined()

      // El núcleo responde siempre, con o sin módulos de costos
      expect((await call('GET', '/api/catalog/ingredients', s)).status).toBe(200)
      const csv = 'fecha;proveedor;insumo;cantidad;unidad;costo unitario\n01/12/2026;Prov;Sal;1;kg;100'
      expect((await call('POST', '/api/import/purchases/preview', { ...s, body: { content: csv } })).data.validRows).toBe(1)

      // La tarjeta pública solo existe con Loyal
      const card = await runWithTenant(`demo-${id}`, () => Customer.findOne().lean())
      if (modules.loyal) {
        expect((await call('GET', `/api/public/loyal/card/${card.cardCode}`, { slug: s.slug })).status).toBe(200)
      } else {
        expect(card).toBeNull()
        expect((await call('GET', '/api/public/loyal/card/ABCDEFGHJK', { slug: s.slug })).status).toBe(403)
      }
    })

    it('los datos de cada módulo solo existen si el módulo está activo', async () => {
      const flow = await call('GET', '/api/flow/stock', sessions['flow'])
      expect(flow.data.items.length).toBeGreaterThan(0)
      const marginOnly = await call('GET', '/api/catalog/ingredients', sessions['margin'])
      expect(marginOnly.data.total).toBeGreaterThan(0)
      const loyalOnly = await call('GET', '/api/catalog/ingredients', sessions['loyal'])
      expect(loyalOnly.data.total).toBe(0)
    })
  })

  describe('los tenants de demo del repo', () => {
    const sessions = {}
    beforeAll(async () => {
      for (const spec of DEMO_TENANTS) {
        await createDemoTenant(spec, ROUNDS)
        sessions[spec.tenantId] = await owner(spec.tenantId)
      }
    })

    it('demogastro cuenta la historia: Bife subió 18 % y el plato pasa a revisar costos', async () => {
      const s = sessions.demogastro
      const alerts = (await call('GET', '/api/margin/alerts', s)).data
      expect(alerts.priceIncreases.map((a) => a.name)).toEqual(expect.arrayContaining(['Bife de chorizo', 'Aceite', 'Tomate']))
      expect(alerts.priceIncreases.find((a) => a.name === 'Bife de chorizo').percent).toBeCloseTo(18, 0)
      const dishes = (await call('GET', '/api/margin/dishes', s)).data.items
      expect(dishes).toHaveLength(11)
      expect(dishes.find((d) => d.name === 'Bife de chorizo con papas')).toMatchObject({ status: 'review', belowTarget: true })
      expect(dishes.some((d) => d.status === 'healthy')).toBe(true)
    })

    it('demogastro: el conteo semanal muestra faltantes en pesos y un día de mucha merma, en las dos sucursales', async () => {
      const s = sessions.demogastro
      for (const branchId of ['centro', 'norte']) {
        const v = (await call('GET', `/api/flow/variance?branchId=${branchId}`, s)).data
        expect(v.summary.shortageCost).toBeGreaterThan(0)
        expect(v.lines.find((l) => l.name === 'Bife de chorizo')).toMatchObject({ status: 'shortage' })
        expect(v.summary.noBase).toBe(0)
        const waste = (await call('GET', `/api/flow/waste?branchId=${branchId}&days=30`, s)).data
        expect(waste.summary.mermaCost).toBeGreaterThan(0)
        expect(waste.summary.desposteCost).toBeGreaterThan(0)
      }
      const heavy = (await call('GET', '/api/flow/waste?branchId=centro&days=30', s)).data.summary.heavyDays
      expect(heavy).toHaveLength(1)
    })

    it('demogastro: clientes, inactivos, reactivados y un pedido de datos abierto', async () => {
      const summary = (await call('GET', '/api/loyal/summary', sessions.demogastro)).data
      expect(summary).toMatchObject({ customers: 60, inactive: 12, reactivated: 18, openRequests: 1, overdueRequests: 0 })
      const inactive = (await call('GET', '/api/loyal/inactive', sessions.demogastro)).data
      expect(inactive.total).toBe(12)
      expect(inactive.withConsent).toBeGreaterThan(0)
      const campaigns = (await call('GET', '/api/loyal/campaigns', sessions.demogastro)).data.items
      expect(campaigns).toHaveLength(1)
      expect(campaigns[0].sent).toBe(5)
    })

    it('los usuarios de demo entran con contraseña y con PIN, y la caja solo estampa', async () => {
      const pin = await call('POST', '/api/auth/login', {
        slug: 'demo-cafeteria-delivery',
        body: { email: demoEmail('demo-cafeteria-delivery', 'caja'), pin: DEMO_PIN }
      })
      expect(pin.status).toBe(200)
      expect(pin.data.permissions).toEqual(['loyal:stamp'])
    })

    it('cada segmento activa solo sus módulos', async () => {
      const modulesOf = async (slug) => Object.keys((await call('GET', '/api/dashboard', sessions[slug])).data.modules).sort()
      expect(await modulesOf('demogastro')).toEqual(['flow', 'loyal', 'margin'])
      expect(await modulesOf('demo-gama-intermedia')).toEqual(['margin'])
      expect(await modulesOf('demo-gama-alta')).toEqual(['flow', 'margin'])
      expect(await modulesOf('demo-cafeteria-delivery')).toEqual(['loyal'])
    })
  })

  describe('reinicio de la demo', () => {
    it('el reinicio cubre todos los modelos con tenantId', () => {
      const covered = new Set(DEMO_MODELS.map((m) => m.modelName))
      const scoped = mongoose
        .modelNames()
        .map((n) => mongoose.model(n))
        .filter((M) => !isTenantExempt(M.schema) && M.schema.path('tenantId'))
        .map((M) => M.modelName)
      expect(scoped.filter((n) => !covered.has(n))).toEqual([])
    })

    it('deja la demo como nueva, es determinístico y no toca a los clientes reales', async () => {
      await bypassTenantScope(async () => {
        await createTenant({ tenantId: 'cliente-real', name: 'Cliente Real', template: 'cafeteria-delivery', owner: { email: 'dueno@real.com', password: 'clave-real' } })
        await createTenant({ tenantId: 'falsa-demo', name: 'Plan demo con otro nombre', template: 'cafeteria-delivery', plan: 'demo' })
      })
      await runWithTenant('cliente-real', () => Customer.create({ name: 'Real', phone: '5491100000000', cardCode: 'REALCODE01' }))
      const first = await createDemoTenant({ tenantId: 'demo-reset', name: 'Demo reset', template: 'cafeteria-delivery' }, ROUNDS)

      // Alguien "juega" con la demo
      await runWithTenant('demo-reset', async () => {
        await Customer.deleteMany({ stamps: { $gte: 0 } })
        await Customer.create({ name: 'Intruso', cardCode: 'INTRUSO001' })
        await User.deleteMany({ role: 'chef' })
      })

      await bypassTenantScope(() => JobLock.deleteMany({}))
      const out = await runDemoReset(new Date(), ROUNDS)
      expect(out).toMatchObject({ skipped: false })
      expect(out.reset).toBe(out.tenants)
      expect(out.tenants).toBeGreaterThanOrEqual(1)

      const demo = await runWithTenant('demo-reset', async () => ({
        customers: await Customer.countDocuments(),
        intruso: await Customer.countDocuments({ name: 'Intruso' }),
        chefs: await User.countDocuments({ role: 'chef' })
      }))
      expect(demo).toEqual({ customers: first.customers, intruso: 0, chefs: 1 })

      // El cliente real y el tenant "falsa-demo" (plan demo pero sin prefijo) quedan intactos
      const real = await runWithTenant('cliente-real', () => Customer.find().lean())
      expect(real.map((c) => c.name)).toEqual(['Real'])
      await expect(resetDemoTenant('cliente-real')).rejects.toThrow(/no es un tenant de demo/)
      await expect(resetDemoTenant('falsa-demo')).rejects.toThrow(/no es un tenant de demo/)

      // Dos reinicios en el mismo minuto: el segundo se saltea (lock)
      expect(await runDemoReset(new Date(), ROUNDS)).toMatchObject({ skipped: true })
    })
  })
})
