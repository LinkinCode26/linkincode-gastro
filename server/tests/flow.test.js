// GastroFlow: cálculos puros y prueba por HTTP con Margin apagado (criterio de la Fase 3).
import '../core/registerPlugins.js'
process.env.JWT_SECRET = 'test-secret'
import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from '../app.js'
import Tenant from '../models/Tenant.js'
import { bypassTenantScope } from '../core/tenantContext.js'
import { invalidateTenantConfig } from '../core/configEngine.js'
import { createTenant } from '../services/tenant.service.js'
import {
  buildVariance,
  classifyVariance,
  computeTheoretical,
  latestBase
} from '../services/flow.service.js'
import { skipWithoutDb } from './helpers/db.js'

const skip = await skipWithoutDb()

// ── Funciones puras ─────────────────────────────────────────────────────────
const at = (day, hour = 3) => new Date(Date.UTC(2026, 10, day, hour)) // 03:00Z = 00:00 en Argentina
const ingredients = new Map([
  ['bife', { _id: 'bife', name: 'Bife', baseUnit: 'g', unitCost: 13, yield: 1 }],
  ['lomo', { _id: 'lomo', name: 'Lomo', baseUnit: 'g', unitCost: 10, yield: 0.8 }],
  ['sal', { _id: 'sal', name: 'Sal', baseUnit: 'g', unitCost: 1, yield: 1 }]
])
const recipes = [
  { _id: 'r1', nameKey: 'bife con tomate', items: [{ ingredientId: 'bife', quantity: 250 }] },
  { _id: 'r2', nameKey: 'lomo grillado', items: [{ ingredientId: 'lomo', quantity: 200 }] }
]
const first = { countedAt: at(2, 12), lines: [{ ingredientId: 'bife', quantity: 10000 }] }
const movements = {
  purchases: [
    { ingredientId: 'bife', quantity: 999, date: at(1) }, // antes del conteo: ya está en el conteo
    { ingredientId: 'bife', quantity: 5000, date: at(4) }
  ],
  sales: [
    { recipeId: 'r1', quantity: 20, date: at(3) },
    { itemName: 'Bife con tomate', quantity: 4, date: at(5) }, // sin recipeId: se cruza por nombre
    { itemName: 'Postre', quantity: 9, date: at(5) }, // sin plato conocido
    { recipeId: 'r1', quantity: 100, date: at(11) } // después del corte
  ],
  wastes: [
    { ingredientId: 'bife', quantity: 500, type: 'vencimiento', date: at(5) },
    { ingredientId: 'bife', quantity: 300, type: 'desposte', date: at(5) } // no descuenta
  ]
}

describe('flow: cálculos', () => {
  it('stock teórico = conteo + compras − consumo − mermas (sin despostes)', () => {
    const base = latestBase([first])
    const { rows, unmatchedSales } = computeTheoretical({
      base,
      ...movements,
      recipes,
      ingredientsById: ingredients,
      until: at(10)
    })
    expect(rows.get('bife')).toMatchObject({
      base: 10000,
      purchased: 5000,
      consumed: 6000, // (20 + 4) × 250
      wasted: 500,
      expected: 8500
    })
    expect(unmatchedSales).toBe(1)
  })

  it('el consumo usa la cantidad bruta (neta / rendimiento)', () => {
    const base = new Map([['lomo', { quantity: 5000, at: at(2) }]])
    const { rows } = computeTheoretical({
      base,
      sales: [{ recipeId: 'r2', quantity: 10, date: at(3) }],
      recipes,
      ingredientsById: ingredients,
      until: at(10)
    })
    expect(rows.get('lomo').consumed).toBe(2500) // 10 × 200 / 0,8
    expect(rows.get('lomo').expected).toBe(2500)
  })

  it('latestBase toma el último conteo de cada insumo y respeta el corte', () => {
    const second = { countedAt: at(10), lines: [{ ingredientId: 'bife', quantity: 8000 }] }
    const older = {
      countedAt: at(2),
      lines: [
        { ingredientId: 'bife', quantity: 10000 },
        { ingredientId: 'lomo', quantity: 5000 }
      ]
    }
    const all = latestBase([second, older])
    expect(all.get('bife').quantity).toBe(8000)
    expect(all.get('lomo').quantity).toBe(5000)
    expect(latestBase([second, older], at(10)).get('bife').quantity).toBe(10000)
  })

  it('classifyVariance respeta la tolerancia', () => {
    expect(classifyVariance(8000, 9500, 5)).toEqual({ variance: -1500, percent: -15.8, status: 'shortage' })
    expect(classifyVariance(9400, 9500, 5).status).toBe('ok')
    expect(classifyVariance(10000, 9500, 5).status).toBe('surplus')
    expect(classifyVariance(9500, 9500, 5)).toMatchObject({ variance: 0, status: 'ok' })
    expect(classifyVariance(100, 0, 5)).toMatchObject({ percent: null, status: 'surplus' })
  })

  it('buildVariance valoriza el desvío y deja sin base los insumos nuevos', () => {
    const count = {
      countedAt: at(10),
      lines: [
        { ingredientId: 'bife', quantity: 8000 },
        { ingredientId: 'sal', quantity: 100 }
      ]
    }
    const { lines, summary } = buildVariance({
      count,
      previous: latestBase([first]),
      movements: {
        purchases: [movements.purchases[1]],
        sales: [movements.sales[0]],
        wastes: [movements.wastes[0]]
      },
      recipes,
      ingredientsById: ingredients,
      tolerancePercent: 5
    })
    expect(lines[0]).toMatchObject({
      ingredientId: 'bife',
      expected: 9500,
      variance: -1500,
      varianceCost: -19500,
      status: 'shortage'
    })
    expect(lines[1]).toMatchObject({ ingredientId: 'sal', status: 'noBase' })
    expect(summary).toMatchObject({
      counted: 2,
      compared: 1,
      noBase: 1,
      outOfTolerance: 1,
      shortageCost: 19500,
      surplusCost: 0
    })
  })
})

// ── API: tenant con Flow y SIN Margin ───────────────────────────────────────
let server
let base
let token
const call = async (method, path, { slug = 'solo', auth = true, body } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      'X-Tenant-Slug': slug
    },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}
const importCsv = (type, content) => call('POST', `/api/import/${type}/confirm`, { body: { content } })

describe.skipIf(skip)('API flow (Margin apagado)', () => {
  let bifeId
  let firstCountId

  beforeAll(async () => {
    for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({})
    invalidateTenantConfig()
    await bypassTenantScope(() =>
      createTenant({
        tenantId: 'solo',
        name: 'Solo Flow',
        template: 'gama-alta',
        owner: { email: 'dueno@solo.com', password: 'clave-solo' }
      })
    )
    await Tenant.updateOne({ tenantId: 'solo' }, { $set: { 'config.modules.margin': false } })
    invalidateTenantConfig('solo')
    server = app.listen(0)
    base = `http://127.0.0.1:${server.address().port}`
    const login = await call('POST', '/api/auth/login', {
      auth: false,
      body: { email: 'dueno@solo.com', password: 'clave-solo' }
    })
    token = login.data.token
  })
  afterAll(async () => {
    server?.close()
    await mongoose.disconnect()
  })

  it('Margin está apagado y Flow responde', async () => {
    expect((await call('GET', '/api/margin/dishes')).status).toBe(403)
    const v = await call('GET', '/api/flow/variance')
    expect(v.status).toBe(200)
    expect(v.data.count).toBeNull()
  })

  it('base: compras, receta y primer conteo', async () => {
    const compras = (d, kg, costo) =>
      `fecha;proveedor;insumo;cantidad;unidad;costo unitario\n${d};Carnes SA;Bife;${kg};kg;${costo}`
    expect((await importCsv('purchases', compras('01/11/2026', 10, '12.000'))).status).toBe(200)
    expect(
      (await importCsv('recipes', 'plato;precio venta;insumo;cantidad;unidad\nBife;9000;Bife;250;g')).status
    ).toBe(200)
    bifeId = (await call('GET', '/api/catalog/ingredients')).data.items.find((i) => i.name === 'Bife')._id

    const c1 = await call('POST', '/api/flow/counts', {
      body: { countedAt: '2026-11-02T12:00:00.000Z', lines: [{ ingredientId: bifeId, quantity: 10000 }] }
    })
    expect(c1.status).toBe(201)
    firstCountId = c1.data.id
  })

  it('movimientos: ventas, compra, merma y desposte', async () => {
    expect(
      (await importCsv('sales', 'fecha;plato;cantidad;precio unitario\n03/11/2026;Bife;20;9000')).status
    ).toBe(200)
    expect(
      (
        await importCsv(
          'purchases',
          'fecha;proveedor;insumo;cantidad;unidad;costo unitario\n04/11/2026;Carnes SA;Bife;5;kg;12.500'
        )
      ).status
    ).toBe(200)
    const merma = await call('POST', '/api/flow/waste', {
      body: { ingredientId: bifeId, quantity: 500, type: 'vencimiento', date: '2026-11-05T15:00:00.000Z' }
    })
    expect(merma.status).toBe(201)
    expect(merma.data.cost).toBe(6250) // 500 g × $12,5
    expect(
      (
        await call('POST', '/api/flow/waste', {
          body: { ingredientId: bifeId, quantity: 300, type: 'desposte', date: '2026-11-05T16:00:00.000Z' }
        })
      ).status
    ).toBe(201)
  })

  it('stock teórico de hoy (el desposte no descuenta)', async () => {
    const { data } = await call('GET', '/api/flow/stock')
    expect(data.items[0]).toMatchObject({
      name: 'Bife',
      expected: 9500, // 10000 + 5000 − 5000 − 500
      purchased: 5000,
      consumed: 5000,
      wasted: 500
    })
  })

  it('segundo conteo: detecta el desvío en pesos', async () => {
    const c2 = await call('POST', '/api/flow/counts', {
      body: { countedAt: '2026-11-10T12:00:00.000Z', lines: [{ ingredientId: bifeId, quantity: 8000 }] }
    })
    expect(c2.status).toBe(201)

    const { data } = await call('GET', '/api/flow/variance')
    expect(data.count.id).toBe(c2.data.id)
    expect(data.lines[0]).toMatchObject({
      expected: 9500,
      counted: 8000,
      variance: -1500,
      varianceCost: -18750, // 1,5 kg × $12.500
      status: 'shortage',
      base: 10000,
      purchased: 5000,
      consumed: 5000,
      wasted: 500
    })
    expect(data.lines[0].variancePercent).toBeCloseTo(-15.8, 1)
    expect(data.summary).toMatchObject({ compared: 1, outOfTolerance: 1, shortageCost: 18750 })

    const old = await call('GET', `/api/flow/variance?countId=${firstCountId}`)
    expect(old.data.lines[0].status).toBe('noBase') // el primer conteo no tiene anterior

    const stock = await call('GET', '/api/flow/stock')
    expect(stock.data.items[0]).toMatchObject({ expected: 8000, value: 100000 })
  })

  it('mermas: reporte en pesos, despostes aparte y día pasado de límite', async () => {
    const r1 = await call('GET', '/api/flow/waste?days=3650')
    expect(r1.data.total).toBe(2)
    expect(r1.data.summary).toMatchObject({ mermaCost: 6250, desposteCost: 3750 })
    expect(r1.data.summary.heavyDays).toEqual([])

    await call('POST', '/api/flow/waste', {
      body: { ingredientId: bifeId, quantity: 3000, type: 'vencimiento', date: '2026-11-06T15:00:00.000Z' }
    })
    const r2 = await call('GET', '/api/flow/waste?days=3650')
    expect(r2.data.summary.mermaCost).toBe(43750)
    expect(r2.data.summary.heavyDays).toEqual([{ day: '2026-11-06', kg: 3 }]) // límite: 2 kg
  })

  it('valida datos de entrada', async () => {
    const waste = (extra) => call('POST', '/api/flow/waste', { body: { ingredientId: bifeId, quantity: 1, type: 'otro', ...extra } })
    expect((await waste({ type: 'xyz' })).status).toBe(400)
    expect((await waste({ quantity: 0 })).status).toBe(400)
    expect((await waste({ date: '2099-01-01T00:00:00.000Z' })).status).toBe(422)
    expect((await waste({ shift: 'Noche' })).status).toBe(422)
    expect((await waste({ warehouse: 'Inexistente' })).status).toBe(422)
    const dup = await call('POST', '/api/flow/counts', {
      body: { lines: [{ ingredientId: bifeId, quantity: 1 }, { ingredientId: bifeId, quantity: 2 }] }
    })
    expect(dup.status).toBe(400)
    expect((await call('GET', '/api/flow/variance?branchId=otra')).status).toBe(422)
  })
})