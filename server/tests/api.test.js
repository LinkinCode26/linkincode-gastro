// Prueba de punta a punta por HTTP: alta de tenant, login, aislamiento, RBAC, módulos e importación.
import '../core/registerPlugins.js'
process.env.JWT_SECRET = 'test-secret'
import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from '../app.js'
import Tenant from '../models/Tenant.js'
import User from '../models/User.js'
import { bypassTenantScope } from '../core/tenantContext.js'
import { createTenant } from '../services/tenant.service.js'
import { invalidateTenantConfig } from '../core/configEngine.js'
import bcrypt from 'bcryptjs'
import { runWithTenant } from '../core/tenantContext.js'
import { skipWithoutDb } from './helpers/db.js'

const skip = await skipWithoutDb()
let server, base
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
const login = async (slug, email, password) =>
  await call('POST', '/api/auth/login', { slug, body: { email, password } })

const COMPRAS =
  'fecha;proveedor;insumo;cantidad;unidad;costo unitario\n01/12/2026;Carnes SA;Bife;2;kg;12.500,50\n02/12/2026;Carnes SA;Bife;1;kg;13.000\n03/12/2026;Verdu;Tomate;3;kg;2.000'
const RECETAS =
  'plato;precio venta;insumo;cantidad;unidad\nBife con tomate;9000;Bife;250;g\nBife con tomate;9000;Tomate;100;g'

describe.skipIf(skip)('API multi-tenant', () => {
  const tokens = {}
  beforeAll(async () => {
    await bypassTenantScope(async () => {
      for (const c of mongoose.connection.collections
        ? Object.values(mongoose.connection.collections)
        : [])
        await c.deleteMany({})
    })
    invalidateTenantConfig()
    await bypassTenantScope(async () => {
      await createTenant({
        tenantId: 'uno',
        name: 'Uno',
        template: 'gama-alta',
        owner: { email: 'dueno@uno.com', password: 'clave-uno' }
      })
      await createTenant({
        tenantId: 'dos',
        name: 'Dos',
        template: 'cafeteria-delivery',
        owner: { email: 'dueno@dos.com', password: 'clave-dos' }
      })
    })
    await runWithTenant('uno', () =>
      User.create({
        email: 'caja@uno.com',
        name: 'Caja',
        role: 'cashier',
        pinHash: bcrypt.hashSync('1234', 4),
        branchIds: ['principal']
      })
    )
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    tokens.uno = (await login('uno', 'dueno@uno.com', 'clave-uno')).data.token
    tokens.dos = (await login('dos', 'dueno@dos.com', 'clave-dos')).data.token
  })
  afterAll(async () => {
    server?.close()
    await mongoose.disconnect()
  })

  it('el endpoint público solo expone marca y sucursales', async () => {
    const { status, data } = await call('GET', '/api/public/tenant/uno')
    expect(status).toBe(200)
    expect(Object.keys(data).sort()).toEqual([
      'branches',
      'logo',
      'name',
      'primaryColor',
      'tenantId'
    ])
    expect((await call('GET', '/api/public/tenant/nadie')).status).toBe(404)
  })

  it('login: credenciales malas, PIN y /me', async () => {
    expect((await login('uno', 'dueno@uno.com', 'mal')).status).toBe(401)
    expect((await login('dos', 'dueno@uno.com', 'clave-uno')).status).toBe(401) // usuario de otro tenant
    const pin = await call('POST', '/api/auth/login', {
      slug: 'uno',
      body: { email: 'caja@uno.com', pin: '1234' }
    })
    expect(pin.data.permissions).toEqual(['loyal:stamp'])
    const me = await call('GET', '/api/auth/me', { token: tokens.uno, slug: 'uno' })
    expect(me.data.config.modules).toMatchObject({ margin: true, flow: true, loyal: false })
  })

  it('el header de tenant tiene que coincidir con el JWT', async () => {
    expect((await call('GET', '/api/auth/me', { token: tokens.uno, slug: 'dos' })).status).toBe(403)
    expect((await call('GET', '/api/auth/me', { token: tokens.uno })).status).toBe(403)
    expect((await call('GET', '/api/auth/me')).status).toBe(401)
  })

  it('módulos: 403 si el tenant no lo tiene activo; RBAC por permiso', async () => {
    expect((await call('GET', '/api/loyal/x', { token: tokens.uno, slug: 'uno' })).status).toBe(403)
    expect((await call('GET', '/api/margin/x', { token: tokens.uno, slug: 'uno' })).status).toBe(
      404
    ) // activo, sin rutas aún
    expect((await call('GET', '/api/margin/x', { token: tokens.dos, slug: 'dos' })).status).toBe(
      403
    )
    const cajero = (
      await call('POST', '/api/auth/login', {
        slug: 'uno',
        body: { email: 'caja@uno.com', pin: '1234' }
      })
    ).data.token
    expect(
      (await call('GET', '/api/catalog/ingredients', { token: cajero, slug: 'uno' })).status
    ).toBe(403)
  })

  it('importación: vista previa, confirmación, idempotencia y aislamiento', async () => {
    const t = { token: tokens.uno, slug: 'uno' }
    const prev = await call('POST', '/api/import/purchases/preview', {
      ...t,
      body: { content: COMPRAS }
    })
    expect(prev.status).toBe(200)
    expect(prev.data).toMatchObject({
      totalRows: 3,
      validRows: 3,
      errorCount: 0,
      alreadyImported: false
    })
    expect(prev.data.stats.newIngredients).toBe(2)

    const ok = await call('POST', '/api/import/purchases/confirm', {
      ...t,
      body: { content: COMPRAS }
    })
    expect(ok.status).toBe(200)
    expect(ok.data).toMatchObject({ imported: 3, newIngredients: 2 })
    expect(
      (await call('POST', '/api/import/purchases/confirm', { ...t, body: { content: COMPRAS } }))
        .status
    ).toBe(409)

    const ing = (await call('GET', '/api/catalog/ingredients', t)).data
    const bife = ing.items.find((i) => i.name === 'Bife')
    expect(bife).toMatchObject({ baseUnit: 'g', unitCost: 13 }) // $13.000/kg la compra más reciente
    const dos = await call('GET', '/api/catalog/ingredients', { token: tokens.dos, slug: 'dos' })
    expect(dos.data.items.find((i) => i.name === 'Bife')).toBeUndefined() // no ve los insumos de uno
  })

  it('recetas por importación y datos aislados entre tenants', async () => {
    const t = { token: tokens.uno, slug: 'uno' }
    const r = await call('POST', '/api/import/recipes/confirm', {
      ...t,
      body: { content: RECETAS }
    })
    expect(r.data).toMatchObject({ recipes: 1 })
    const rec = (await call('GET', '/api/catalog/recipes', t)).data
    expect(rec.items[0].items).toHaveLength(2)
    const other = await call('GET', '/api/catalog/recipes', { token: tokens.dos, slug: 'dos' })
    expect(other.data.items).toHaveLength(0)
  })

  it('margin: costo por plato, detalle, historial, simulador y KPIs', async () => {
    const t = { token: tokens.uno, slug: 'uno' }
    const list = await call('GET', '/api/margin/dishes', t)
    expect(list.status).toBe(200)
    const dish = list.data.items[0]
    expect(dish).toMatchObject({ name: 'Bife con tomate', cost: 3450, status: 'tight', issue: null })
    expect(dish.margin).toBeCloseTo(61.67, 1)

    const detail = await call('GET', `/api/margin/dishes/${dish.id}`, t)
    expect(detail.data.lines).toHaveLength(2)
    const hist = await call('GET', `/api/margin/dishes/${dish.id}/history`, t)
    expect(hist.data.points.at(-1).cost).toBe(3450)

    const bifeId = (await call('GET', '/api/catalog/ingredients', t)).data.items.find(
      (i) => i.name === 'Bife'
    )._id
    const sim = await call('POST', '/api/margin/simulate', {
      ...t,
      body: { changes: [{ ingredientId: bifeId, percent: 10 }] }
    })
    expect(sim.status).toBe(200)
    expect(sim.data.summary.affected).toBe(1)
    expect(sim.data.items[0].after.cost).toBe(3775)
    expect(
      (
        await call('POST', '/api/margin/simulate', {
          ...t,
          body: { changes: [{ ingredientId: bifeId }] }
        })
      ).status
    ).toBe(400)

    const summary = await call('GET', '/api/margin/summary', t)
    expect(summary.data.kpis).toMatchObject({ belowTarget: 1, incomplete: 0, priceIncreases: 0 })
    expect((await call('GET', '/api/margin/alerts', t)).data.belowTargetTotal).toBe(1)

    // el otro tenant no tiene Margin activo
    const dos = { token: tokens.dos, slug: 'dos' }
    expect((await call('GET', '/api/margin/dishes', dos)).status).toBe(403)
  })  

  it('un insumo de otro tenant no se puede referenciar', async () => {
    const dosIng = (
      await call('POST', '/api/catalog/ingredients', {
        token: tokens.dos,
        slug: 'dos',
        body: { name: 'Leche', baseUnit: 'ml' }
      })
    ).data
    const res = await call('POST', '/api/catalog/recipes', {
      token: tokens.uno,
      slug: 'uno',
      body: { name: 'Café', items: [{ ingredientId: dosIng._id, quantity: 100 }] }
    })
    expect(res.status).toBe(422)
  })

  it('archivo con errores: se rechaza salvo que se omitan las filas inválidas', async () => {
    const malo = COMPRAS + '\nfecha-mala;X;Sal;1;kg;100'
    const t = { token: tokens.uno, slug: 'uno' }
    const prev = await call('POST', '/api/import/purchases/preview', {
      ...t,
      body: { content: malo }
    })
    expect(prev.data.errorCount).toBe(1)
    expect(
      (await call('POST', '/api/import/purchases/confirm', { ...t, body: { content: malo } }))
        .status
    ).toBe(422)
  })

  it('Tenant fuera del plugin y usuarios sin cruce', async () => {
    expect(await Tenant.countDocuments()).toBe(2)
    expect(await runWithTenant('dos', () => User.countDocuments())).toBe(1)
  })
})
