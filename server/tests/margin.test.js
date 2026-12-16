// Cálculos de GastroMargin (funciones puras, sin base de datos).
import '../core/registerPlugins.js'
import { describe, expect, it } from 'vitest'
import { marginSettingsSchema } from '../core/configSchemas.js'
import {
  buildDishHistory,
  buildSummary,
  detectPriceIncreases,
  evaluateDish,
  simulateChanges,
  statusFor
} from '../services/margin.service.js'

const margin = marginSettingsSchema.parse({})
const ing = (id, name, unitCost, extra = {}) => [
  id,
  { _id: id, name, baseUnit: 'g', unitCost, yield: 1, ...extra }
]
const ingredients = new Map([
  ing('bife', 'Bife', 13),
  ing('tomate', 'Tomate', 2),
  ing('lomo', 'Lomo', 10, { yield: 0.8 }),
  ing('sal', 'Sal', 0)
])
const recipe = (id, name, salePrice, items) => ({
  _id: id,
  name,
  nameKey: name.toLowerCase(),
  salePrice,
  items: items.map(([ingredientId, quantity]) => ({ ingredientId, quantity }))
})
const bife = recipe('r1', 'Bife con tomate', 9000, [['bife', 250], ['tomate', 100]])
const asado = recipe('asado', 'Tomate asado', 2300, [['tomate', 400]])
const sinSal = recipe('sinsal', 'Sin sal', 1000, [['tomate', 100], ['sal', 10]])
const lomo = recipe('lomo', 'Lomo', 10000, [['lomo', 200]])

describe('margin: defaults', () => {
  it('completa los umbrales de alerta de precios', () => {
    expect(margin.priceAlertPercent).toBe(10)
    expect(margin.priceAlertDays).toBe(30)
  })
})

describe('margin: costo por plato', () => {
  it('suma cantidad × costo unitario y calcula food cost, margen y estado', () => {
    const d = evaluateDish(bife, ingredients, margin)
    expect(d.cost).toBe(3450) // 250 × 13 + 100 × 2
    expect(d.foodCost).toBeCloseTo(38.33, 2)
    expect(d.margin).toBeCloseTo(61.67, 2)
    expect(d).toMatchObject({ status: 'tight', issue: null, belowTarget: true })
  })

  it('aplica el rendimiento: cantidad bruta = neta / rendimiento', () => {
    const d = evaluateDish(lomo, ingredients, margin)
    expect(d.cost).toBe(2500) // 200 / 0,8 = 250 g × 10
    expect(d).toMatchObject({ foodCost: 25, margin: 75, status: 'healthy', belowTarget: false })
  })

  it('sin costo completo o sin precio no hay margen ni estado', () => {
    expect(evaluateDish(sinSal, ingredients, margin)).toMatchObject({
      status: null,
      margin: null,
      issue: 'missingCost'
    })
    const sinPrecio = evaluateDish({ ...bife, salePrice: 0 }, ingredients, margin)
    expect(sinPrecio).toMatchObject({ cost: 3450, status: null, margin: null, issue: 'noPrice' })
  })

  it('el desglose reparte el costo entre los insumos', () => {
    const d = evaluateDish(bife, ingredients, margin, { withLines: true })
    expect(d.lines.map((l) => l.share)).toEqual([94.2, 5.8])
  })

  it('statusFor respeta los límites de las bandas', () => {
    const s = (n) => statusFor(n, margin.statusBands)
    expect([s(35), s(35.01), s(42), s(48), s(48.01), s(100)]).toEqual([
      'healthy',
      'tight',
      'tight',
      'review',
      'critical',
      'critical'
    ])
    expect(s(null)).toBeNull()
  })
})

describe('margin: simulador', () => {
  const recipes = [bife, asado, sinSal, lomo]

  it('recalcula solo los platos que usan el insumo y ordena por impacto', () => {
    const r = simulateChanges(recipes, ingredients, margin, [{ ingredientId: 'tomate', percent: 10 }])
    expect(r.summary).toMatchObject({ affected: 2, skipped: 1, newBelowTarget: 1 })
    expect(r.items.map((i) => i.id)).toEqual(['asado', 'r1'])
    expect(r.items[0]).toMatchObject({ crossedTarget: true })
    expect(r.items[1].after.cost).toBe(3470) // 250 × 13 + 100 × 2,2
    expect(r.applied[0]).toMatchObject({ name: 'Tomate', from: 2, percent: 10 })
  })

  it('+10 % al bife da la cifra de control', () => {
    const r = simulateChanges([bife], ingredients, margin, [{ ingredientId: 'bife', percent: 10 }])
    expect(r.items[0].after.cost).toBe(3775)
    expect(r.items[0].after.margin).toBeCloseTo(58.06, 2)
    expect(r.items[0].marginDelta).toBeCloseTo(-3.61, 2)
  })

  it('acepta un costo nuevo y rechaza insumos inexistentes', () => {
    const r = simulateChanges([bife], ingredients, margin, [{ ingredientId: 'bife', unitCost: 15 }])
    expect(r.items[0].after.cost).toBe(3950)
    expect(() =>
      simulateChanges([bife], ingredients, margin, [{ ingredientId: 'nada', percent: 5 }])
    ).toThrow(/no existen/)
  })
})

describe('margin: historial y alertas', () => {
  const at = (d) => new Date(`2026-12-${d}T03:00:00Z`)

  it('el historial del plato espera a que todos los insumos tengan precio', () => {
    const snaps = [
      { ingredientId: 'bife', unitCost: 12, effectiveAt: at('01') },
      { ingredientId: 'tomate', unitCost: 2, effectiveAt: at('02') },
      { ingredientId: 'bife', unitCost: 13, effectiveAt: at('03') }
    ]
    const points = buildDishHistory(bife, ingredients, snaps)
    expect(points.map((p) => p.cost)).toEqual([3200, 3450])
    expect(points.map((p) => p.foodCost)).toEqual([35.56, 38.33])
  })

  it('detecta subas sobre el umbral y usa el primer snapshot como base si no hay previo', () => {
    const rises = detectPriceIncreases(
      [
        { ingredientId: 'a', unitCost: 10 },
        { ingredientId: 'c', unitCost: 10 }
      ],
      [
        { ingredientId: 'a', unitCost: 12 },
        { ingredientId: 'b', unitCost: 5 },
        { ingredientId: 'c', unitCost: 10.5 },
        { ingredientId: 'd', unitCost: 100 },
        { ingredientId: 'd', unitCost: 150 }
      ],
      10
    )
    expect(rises.map((r) => [r.ingredientId, r.percent])).toEqual([
      ['d', 50],
      ['a', 20]
    ])
  })

  it('el resumen cuenta estados y calcula el margen promedio de los platos evaluables', () => {
    const dishes = [bife, asado, sinSal, lomo].map((r) => evaluateDish(r, ingredients, margin))
    const s = buildSummary(dishes, margin, [{}])
    expect(s.byStatus).toEqual({ healthy: 2, tight: 1, review: 0, critical: 0, incomplete: 1 })
    expect(s.kpis.avgMargin).toBeCloseTo(67.3, 1)
    expect(s.kpis).toMatchObject({ belowTarget: 1, incomplete: 1, priceIncreases: 1 })
  })
})