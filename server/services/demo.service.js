// Demo (ROADMAP Fase 5): datos ficticios por tenant.
// Carta de parrilla con historial de precios, conteos y mermas (Flow) y clientes con sellos (Loyal),
// según los módulos activos del tenant. Las fechas son relativas a "ahora": la demo siempre se ve al día.
// El azar es determinístico (semilla = tenantId): el mismo tenant produce siempre la misma historia.
// Solo se reinician tenants de demo (plan "demo" e id que empiece con "demo"): ver resetDemoTenant().
import bcrypt from 'bcryptjs'
import AuditLog from '../models/AuditLog.js'
import Campaign from '../models/Campaign.js'
import Customer from '../models/Customer.js'
import ErasureRequest from '../models/ErasureRequest.js'
import ImportBatch from '../models/ImportBatch.js'
import Ingredient, { toNameKey } from '../models/Ingredient.js'
import PriceSnapshot from '../models/PriceSnapshot.js'
import Purchase from '../models/Purchase.js'
import Recipe from '../models/Recipe.js'
import Sale from '../models/Sale.js'
import StampEvent from '../models/StampEvent.js'
import StockCount from '../models/StockCount.js'
import Tenant from '../models/Tenant.js'
import User from '../models/User.js'
import WasteLog from '../models/WasteLog.js'
import { parseTenantConfig } from '../core/configEngine.js'
import { bypassTenantScope, runWithTenant } from '../core/tenantContext.js'
import { computeTheoretical, latestBase } from './flow.service.js'
import {
  CONSENT_VERSION,
  ERASURE_BUSINESS_DAYS,
  addBusinessDays,
  generateCardCode,
  monthStart
} from './loyal.service.js'
import { createTenant } from './tenant.service.js'
import { hasPermission } from '../core/permissions.js'

export const DEMO_PASSWORD = 'demo1234'
export const DEMO_PIN = '1234'

const CENTRO = { id: 'centro', name: 'Centro', shifts: ['Mañana', 'Noche'] }
const NORTE = { id: 'norte', name: 'Norte', shifts: ['Mañana', 'Noche'] }

/** Los tenants de demo: uno con todo (demogastro) y uno por segmento. */
export const DEMO_TENANTS = [
  {
    tenantId: 'demogastro',
    name: 'Demo Gastro',
    template: 'gama-alta',
    modules: { margin: true, flow: true, loyal: true },
    branches: [CENTRO, NORTE],
    limits: { branches: 2, users: 10 }
  },
  {
    tenantId: 'demo-gama-intermedia',
    name: 'Parrilla del Puerto (demo)',
    template: 'gama-intermedia',
    branches: [{ id: 'principal', name: 'Principal', shifts: ['Mañana', 'Noche'] }]
  },
  {
    tenantId: 'demo-gama-alta',
    name: 'Parrilla Los Álamos (demo)',
    template: 'gama-alta',
    branches: [CENTRO, NORTE],
    limits: { branches: 2, users: 10 }
  },
  {
    tenantId: 'demo-cafeteria-delivery',
    name: 'Café Cinco Esquinas (demo)',
    template: 'cafeteria-delivery',
    branches: [{ id: 'principal', name: 'Principal', shifts: [] }]
  }
]

const DEMO_USERS = [
  ['dueno', 'Dueño Demo', 'owner'],
  ['chef', 'Chef Demo', 'chef'],
  ['deposito', 'Depósito Demo', 'stockManager'],
  ['caja', 'Caja Demo', 'cashier']
]

export const demoEmail = (tenantId, local) => `${local}@${tenantId}.test`

/** Todos los modelos con tenantId: lo que se borra al reiniciar. Un test verifica que no falte ninguno. */
export const DEMO_MODELS = [
  AuditLog,
  Campaign,
  Customer,
  ErasureRequest,
  ImportBatch,
  Ingredient,
  PriceSnapshot,
  Purchase,
  Recipe,
  Sale,
  StampEvent,
  StockCount,
  User,
  WasteLog
]

// ── Utilidades ──────────────────────────────────────────────────────────────

const DAY = 24 * 60 * 60 * 1000
const AR_OFFSET_MS = 3 * 60 * 60 * 1000 // Argentina: UTC-3, sin horario de verano
const round = (n, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits

/** Mulberry32: azar con semilla. */
function rng(seed) {
  let a = [...String(seed)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hace `daysAgo` días, a las `hourUtc` (15 UTC = 12:00 en Argentina). */
function dayAt(now, daysAgo, hourUtc = 15) {
  const d = new Date(now.getTime() - daysAgo * DAY)
  d.setUTCHours(hourUtc, 0, 0, 0)
  return d
}

// ── Catálogo de la demo ─────────────────────────────────────────────────────

// [insumo, unidad base, precio por kg / l / unidad, rendimiento, proveedor]
const CATALOG = [
  ['Bife de chorizo', 'g', 14500, 0.85, 'Carnes del Sur'],
  ['Asado de tira', 'g', 9800, 0.75, 'Carnes del Sur'],
  ['Vacío', 'g', 11200, 0.8, 'Carnes del Sur'],
  ['Chorizo', 'g', 7200, 1, 'Carnes del Sur'],
  ['Pollo (pechuga)', 'g', 6400, 0.9, 'Carnes del Sur'],
  ['Papa', 'g', 1400, 0.85, 'Verdulería Central'],
  ['Tomate', 'g', 2600, 0.95, 'Verdulería Central'],
  ['Lechuga', 'g', 3200, 0.8, 'Verdulería Central'],
  ['Cebolla', 'g', 1200, 0.9, 'Verdulería Central'],
  ['Aceite', 'ml', 3100, 1, 'Distribuidora Norte'],
  ['Queso muzzarella', 'g', 8900, 1, 'Distribuidora Norte'],
  ['Harina', 'g', 1100, 1, 'Distribuidora Norte'],
  ['Dulce de leche', 'g', 4800, 1, 'Distribuidora Norte'],
  ['Helado', 'g', 5500, 1, 'Distribuidora Norte'],
  ['Huevo', 'u', 300, 1, 'Distribuidora Norte'],
  ['Pan', 'u', 450, 1, 'Panadería Don Luis'],
  ['Gaseosa', 'u', 1200, 1, 'Bebidas del Plata'],
  ['Cerveza', 'u', 1600, 1, 'Bebidas del Plata']
]

// [plato, código de caja, categoría, precio, [[insumo, cantidad neta en unidad base]], ventas por día en una sucursal]
const DISHES = [
  ['Bife de chorizo con papas', 'P01', 'Parrilla', 16500, [['Bife de chorizo', 350], ['Papa', 250], ['Aceite', 30]], 14],
  ['Asado de tira con ensalada', 'P02', 'Parrilla', 15800, [['Asado de tira', 400], ['Lechuga', 100], ['Tomate', 100]], 12],
  ['Vacío con papas', 'P03', 'Parrilla', 15200, [['Vacío', 350], ['Papa', 250], ['Aceite', 30]], 10],
  ['Choripán', 'P04', 'Minutas', 6200, [['Chorizo', 180], ['Pan', 1]], 22],
  ['Milanesa napolitana', 'P05', 'Minutas', 11900, [['Pollo (pechuga)', 250], ['Queso muzzarella', 80], ['Tomate', 60], ['Huevo', 1], ['Harina', 40], ['Aceite', 60]], 13],
  ['Ensalada mixta', 'P06', 'Minutas', 5400, [['Lechuga', 150], ['Tomate', 120], ['Cebolla', 40], ['Aceite', 10]], 9],
  ['Papas fritas', 'P07', 'Minutas', 4800, [['Papa', 350], ['Aceite', 80]], 18],
  ['Flan casero', 'P08', 'Postres', 4200, [['Huevo', 2], ['Dulce de leche', 60]], 8],
  ['Helado con dulce de leche', 'P09', 'Postres', 4500, [['Helado', 150], ['Dulce de leche', 30]], 7],
  ['Gaseosa', 'P10', 'Bebidas', 2800, [['Gaseosa', 1]], 30],
  ['Cerveza', 'P11', 'Bebidas', 3600, [['Cerveza', 1]], 25]
]

// Subas recientes de precio: [insumo, hace cuántos días, variación]. Disparan las alertas de Margin.
const JUMPS = [
  ['Bife de chorizo', 8, 0.18],
  ['Aceite', 14, 0.12],
  ['Tomate', 5, 0.25]
]
const HISTORY_DAYS = [150, 120, 90, 60, 35] // un precio por mes; el de hace 35 días es la base de las alertas
const LOT = { g: 20000, ml: 10000, u: 120 } // tamaño de cada compra de la historia de precios

// Flow: conteo inicial hace 28 días y conteo semanal hace 2 días.
const COUNT1_DAYS = 28
const COUNT2_DAYS = 2
// Lo que se ve en el conteo: faltantes de carne y aceite, un sobrante de cebolla. El resto cierra dentro de la tolerancia.
const COUNT_STORY = new Map([
  ['Bife de chorizo', 0.87],
  ['Aceite', 0.91],
  ['Asado de tira', 0.92],
  ['Cebolla', 1.07]
])
// [hace cuántos días, insumo, cantidad en unidad base, motivo]. Hace 3 días hay un día de mucha merma (> 2 kg).
const WASTE_PLAN = [
  [27, 'Lechuga', 600, 'vencimiento'],
  [24, 'Queso muzzarella', 400, 'vencimiento'],
  [21, 'Cerveza', 3, 'rotura'],
  [18, 'Papa', 1200, 'preparacion'],
  [16, 'Bife de chorizo', 700, 'desposte'],
  [14, 'Asado de tira', 900, 'desposte'],
  [12, 'Tomate', 800, 'vencimiento'],
  [10, 'Gaseosa', 2, 'rotura'],
  [9, 'Pan', 10, 'consumo'],
  [7, 'Vacío', 600, 'desposte'],
  [5, 'Pollo (pechuga)', 500, 'vencimiento'],
  [3, 'Lechuga', 1500, 'vencimiento'],
  [3, 'Tomate', 1200, 'vencimiento'],
  [1, 'Cebolla', 300, 'preparacion']
]

const FIRST_NAMES = ['Lucía', 'Martín', 'Sofía', 'Mateo', 'Valentina', 'Joaquín', 'Camila', 'Tomás', 'Julieta', 'Nicolás', 'Agustina', 'Facundo', 'Micaela', 'Santiago', 'Florencia', 'Lautaro', 'Rocío', 'Franco', 'Paula', 'Gonzalo']
const LAST_NAMES = ['Gómez', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'Pérez', 'Sánchez', 'Romero', 'Díaz', 'Álvarez', 'Torres', 'Ruiz', 'Acosta', 'Benítez', 'Medina']
const RETURNED = 18 // volvieron este mes (la meta mensual es 40)
const INACTIVE = 12 // hace tiempo que no vienen
const REGULAR = 30

const money = (n, unit) => round(n, unit === 'u' ? 2 : 4)
const priceAt = (points, date) => (points.findLast((p) => p.at <= date) ?? points[0]).unitCost

/** Historia de precios: un precio por mes con pequeñas subas y, al final, las subas recientes de JUMPS. */
function buildPriceHistory(rand, now) {
  const history = new Map()
  for (const [name, unit, price] of CATALOG) {
    const base = unit === 'u' ? price : price / 1000
    const growth = [1]
    for (let k = 1; k < HISTORY_DAYS.length; k++) growth.push(growth[k - 1] * (1 + (-0.02 + rand() * 0.07)))
    const last = growth.at(-1) // el precio de hace 35 días es el del catálogo
    const points = HISTORY_DAYS.map((days, k) => ({
      at: dayAt(now, days, 14),
      unitCost: money((base * growth[k]) / last, unit)
    }))
    for (const [jumpName, days, pct] of JUMPS) {
      if (jumpName === name) points.push({ at: dayAt(now, days, 14), unitCost: money(base * (1 + pct), unit) })
    }
    points.sort((a, b) => a.at - b.at)
    history.set(name, points)
  }
  return history
}

// ── Seed por partes (siempre dentro del contexto de un tenant) ──────────────

async function seedUsers(config, bcryptRounds) {
  const [passwordHash, pinHash] = await Promise.all([
    bcrypt.hash(DEMO_PASSWORD, bcryptRounds),
    bcrypt.hash(DEMO_PIN, bcryptRounds)
  ])
  const all = config.branches.map((b) => b.id)
  const docs = DEMO_USERS.map(([local, name, role]) => ({
    email: demoEmail(config.tenantId, local),
    name,
    role,
    passwordHash,
    pinHash,
    branchIds: role === 'cashier' ? all.slice(0, 1) : all
  }))
  return (await User.insertMany(docs)).map((d) => d.toObject())
}

/** Insumos, historial de precios, compras que lo originan y recetas: es el núcleo que usan Margin y Flow. */
async function seedCatalog(config, { now, rand }) {
  const history = buildPriceHistory(rand, now)
  const branchId = config.branches[0].id

  const ingredients = (
    await Ingredient.insertMany(
      CATALOG.map(([name, baseUnit, , yieldRate]) => {
        const last = history.get(name).at(-1)
        return { name, baseUnit, yield: yieldRate, unitCost: last.unitCost, costUpdatedAt: last.at }
      })
    )
  ).map((d) => d.toObject())
  const idByName = new Map(ingredients.map((i) => [i.name, i._id]))

  await PriceSnapshot.insertMany(
    CATALOG.flatMap(([name]) =>
      history.get(name).map((p) => ({
        ingredientId: idByName.get(name),
        unitCost: p.unitCost,
        effectiveAt: p.at,
        source: 'import'
      }))
    )
  )

  const snapshotPurchases = CATALOG.flatMap(([name, unit, , , supplier]) =>
    history.get(name).map((p) => ({
      branchId,
      date: p.at,
      supplier,
      ingredientId: idByName.get(name),
      quantity: LOT[unit],
      unitCost: p.unitCost,
      total: round(LOT[unit] * p.unitCost)
    }))
  )
  await Purchase.insertMany(snapshotPurchases)

  const recipes = (
    await Recipe.insertMany(
      DISHES.map(([name, code, category, salePrice, items]) => ({
        name,
        externalCode: code,
        category,
        salePrice,
        items: items.map(([ingredient, quantity]) => ({ ingredientId: idByName.get(ingredient), quantity }))
      }))
    )
  ).map((d) => d.toObject())
  const dishes = DISHES.map(([name, code, , price, items, perDay], i) => ({
    id: recipes[i]._id,
    name,
    code,
    price,
    items,
    perDay
  }))

  return { history, ingredients, idByName, recipes, dishes, snapshotPurchases }
}

/** Ventas, compras semanales, mermas y dos conteos por sucursal. El conteo semanal sale de lo que "debería haber". */
async function seedFlow(config, { now, rand, users, catalog }) {
  const { history, ingredients, idByName, recipes, dishes, snapshotPurchases } = catalog
  const ingredientsById = new Map(ingredients.map((i) => [String(i._id), i]))
  const byName = new Map(ingredients.map((i) => [i.name, i]))
  const supplierOf = new Map(CATALOG.map(([name, , , , supplier]) => [name, supplier]))
  const warehouse = config.rules.flow.warehouses[0]
  const counter = users.find((u) => u.role === 'stockManager')._id
  const count1At = dayAt(now, COUNT1_DAYS)
  const count2At = dayAt(now, COUNT2_DAYS)
  const stepOf = (ing) => (ing.baseUnit === 'u' ? 1 : 100)
  const totals = { sales: 0, purchases: 0, counts: 0, wastes: 0 }

  for (const [b, branch] of config.branches.entries()) {
    const scale = b === 0 ? 1 : 0.7
    const shifts = branch.shifts.length ? branch.shifts : [null]
    const sales = []
    const weeks = Array.from({ length: Math.ceil((COUNT1_DAYS - 1) / 7) }, () => new Map()) // consumo por semana

    for (let d = COUNT1_DAYS - 1; d >= 1; d--) {
      const week = Math.floor((COUNT1_DAYS - 1 - d) / 7)
      const weekday = new Date(dayAt(now, d).getTime() - AR_OFFSET_MS).getUTCDay()
      const dayFactor = [0, 5, 6].includes(weekday) ? 1.45 : 0.85 // dom, vie y sáb venden más
      shifts.forEach((shift, s) => {
        const hour = shifts.length === 1 ? 18 : 13 + Math.round((s * 10) / (shifts.length - 1))
        const date = dayAt(now, d, hour)
        for (const dish of dishes) {
          const quantity = Math.round(((dish.perDay * scale * dayFactor) / shifts.length) * (0.75 + rand() * 0.5))
          if (quantity < 1) continue
          sales.push({
            branchId: branch.id,
            shift,
            date,
            itemName: dish.name,
            externalCode: dish.code,
            recipeId: dish.id,
            quantity,
            unitPrice: dish.price,
            total: quantity * dish.price
          })
          for (const [name, net] of dish.items) {
            weeks[week].set(name, (weeks[week].get(name) ?? 0) + (quantity * net) / byName.get(name).yield)
          }
        }
      })
    }

    // Una compra por semana que cubre lo que se va a consumir (con un poco de margen).
    const purchases = []
    weeks.forEach((consumed, w) => {
      const date = dayAt(now, COUNT1_DAYS - 1 - 7 * w, 14)
      for (const [name, used] of consumed) {
        const step = stepOf(byName.get(name))
        const quantity = Math.round((used * (0.97 + rand() * 0.08)) / step) * step
        if (quantity <= 0) continue
        const unitCost = priceAt(history.get(name), date)
        purchases.push({
          branchId: branch.id,
          date,
          supplier: supplierOf.get(name),
          ingredientId: idByName.get(name),
          quantity,
          unitCost,
          total: round(quantity * unitCost)
        })
      }
    })

    const wastes = WASTE_PLAN.map(([days, name, quantity, type]) => {
      const q = b === 0 ? quantity : Math.max(1, Math.round(quantity * 0.6))
      const ing = byName.get(name)
      const date = dayAt(now, days, 17)
      const unitCost = priceAt(history.get(name), date)
      return {
        branchId: branch.id,
        shift: branch.shifts.at(-1),
        warehouse,
        date,
        ingredientId: ing._id,
        baseUnit: ing.baseUnit,
        quantity: q,
        type,
        unitCost,
        cost: round(q * unitCost)
      }
    })

    // Conteo inicial: la mitad del consumo semanal promedio. Conteo semanal: lo que debería haber, con la historia de COUNT_STORY.
    const count1Lines = ingredients.map((ing) => {
      const weekly = weeks.reduce((sum, w) => sum + (w.get(ing.name) ?? 0), 0) / weeks.length
      return { ingredientId: ing._id, quantity: Math.round((weekly * 0.5) / stepOf(ing)) * stepOf(ing) }
    })
    const { rows } = computeTheoretical({
      base: latestBase([{ countedAt: count1At, lines: count1Lines }]),
      purchases: [...snapshotPurchases.filter((p) => p.branchId === branch.id), ...purchases],
      sales,
      wastes,
      recipes,
      ingredientsById,
      until: count2At
    })
    const count2Lines = [...rows.values()].map((row) => {
      const name = ingredientsById.get(row.ingredientId).name
      const factor = COUNT_STORY.get(name) ?? 0.985 + rand() * 0.03
      return { ingredientId: row.ingredientId, quantity: Math.max(0, Math.round(row.expected * factor)) }
    })

    await Sale.insertMany(sales)
    await Purchase.insertMany(purchases)
    await WasteLog.insertMany(wastes)
    await StockCount.insertMany([
      { branchId: branch.id, warehouse, countedAt: count1At, lines: count1Lines, note: 'Conteo inicial', userId: counter },
      { branchId: branch.id, warehouse, countedAt: count2At, lines: count2Lines, note: 'Conteo semanal', userId: counter }
    ])
    totals.sales += sales.length
    totals.purchases += purchases.length
    totals.wastes += wastes.length
    totals.counts += 2
  }
  return totals
}

/** Clientes con tarjeta: los que volvieron este mes, los que no vuelven y los habituales; una campaña y un pedido de datos. */
async function seedLoyal(config, { now, rand, users }) {
  const loyal = config.rules.loyal
  const cashier = users.find((u) => u.role === 'cashier')._id
  const owner = users.find((u) => u.role === 'owner')._id
  const branchId = config.branches[0].id
  const from = monthStart(now)
  const inMonth = () => new Date(from.getTime() + rand() * (now.getTime() - from.getTime()))
  const ago = (days) => new Date(now.getTime() - days * DAY)
  const recentSpan = Math.max(1, Math.min(25, Math.floor(loyal.inactiveDays / 2)))
  const codes = new Set()
  const specs = []

  for (let i = 0; i < RETURNED + INACTIVE + REGULAR; i++) {
    const tier = i < RETURNED ? 'returned' : i < RETURNED + INACTIVE ? 'inactive' : 'regular'
    const first = FIRST_NAMES[i % FIRST_NAMES.length]
    const last = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length]
    const phone = i % 10 === 9 ? undefined : `54911${String(50_000_000 + i * 1237).padStart(8, '0')}`
    const email = !phone || i % 3 === 0 ? `${toNameKey(first)}.${toNameKey(last)}${i}@ejemplo.com.ar` : undefined

    const rewardsAvailable = i % 7 === 0 ? 1 : 0
    const rewardsRedeemed = tier === 'regular' ? Math.floor(rand() * 3) : 0
    const stamps = Math.floor(rand() * loyal.stampsPerReward)

    const events = []
    if (tier === 'returned') {
      events.push({ type: 'stamp', at: inMonth(), reactivated: true })
    } else if (tier === 'inactive') {
      const days = loyal.inactiveDays + 5 + Math.floor(rand() * 70)
      events.push({ type: 'stamp', at: ago(days), reactivated: false })
    } else {
      const visits = 1 + Math.floor(rand() * 3)
      for (let v = 0; v < visits; v++) events.push({ type: 'stamp', at: ago(rand() * recentSpan), reactivated: false })
      if (rewardsRedeemed && i % 2 === 0) events.push({ type: 'redeem', at: ago(rand() * recentSpan), reactivated: false })
    }
    const stampTimes = events.filter((e) => e.type === 'stamp').map((e) => e.at.getTime())

    const consented = i % 3 !== 2 // aceptó novedades en algún momento
    const marketingOptIn = consented && i % 11 !== 5 // y algunos se dieron de baja después
    const consentLog = consented
      ? [{ granted: true, at: ago(20 + Math.floor(rand() * 60)), source: i % 2 ? 'card' : 'counter', textVersion: CONSENT_VERSION, ...(i % 2 ? {} : { userId: cashier }) }]
      : []
    if (consented && !marketingOptIn) {
      consentLog.push({ granted: false, at: ago(Math.floor(rand() * 15)), source: 'card', textVersion: CONSENT_VERSION })
    }

    let cardCode
    do {
      cardCode = generateCardCode()
    } while (codes.has(cardCode))
    codes.add(cardCode)

    specs.push({
      tier,
      events,
      customer: {
        name: `${first} ${last}`,
        phone,
        email,
        cardCode,
        branchId,
        stamps,
        totalStamps: stamps + (rewardsAvailable + rewardsRedeemed) * loyal.stampsPerReward,
        rewardsAvailable,
        rewardsRedeemed,
        lastStampAt: stampTimes.length ? new Date(Math.max(...stampTimes)) : undefined,
        lastVisitAt: new Date(Math.max(...events.map((e) => e.at.getTime()))),
        marketingOptIn,
        consentLog
      }
    })
  }

  const docs = await Customer.insertMany(specs.map((s) => s.customer))
  await StampEvent.insertMany(
    specs.flatMap((s, i) =>
      s.events.map((e) => ({ customerId: docs[i]._id, branchId, type: e.type, reactivated: e.reactivated, at: e.at, userId: cashier }))
    )
  )

  // Campaña ya armada para "los que no vuelven", con los primeros envíos marcados.
  const recipients = specs.flatMap((s, i) =>
    s.tier === 'inactive' && s.customer.marketingOptIn && s.customer.phone ? [docs[i]._id] : []
  )
  if (recipients.length) {
    await Campaign.create({
      name: 'Volvé, te extrañamos',
      channel: 'whatsapp',
      audience: 'inactive',
      message: 'Hola {nombre}, hace rato que no te vemos por acá. Pasá esta semana y te sumamos un sello de regalo.',
      recipients: recipients.map((customerId, k) => ({ customerId, ...(k < 5 ? { sentAt: ago(2) } : {}) })),
      userId: owner
    })
  }

  // Un pedido de eliminación de datos abierto, dentro de plazo (Ley 25.326).
  const receivedAt = ago(1)
  await ErasureRequest.create({
    customerId: docs.at(-1)._id,
    note: 'Quiero que borren mis datos',
    receivedAt,
    dueAt: addBusinessDays(receivedAt, ERASURE_BUSINESS_DAYS)
  })

  return { customers: docs.length, stampEvents: specs.reduce((n, s) => n + s.events.length, 0), campaigns: recipients.length ? 1 : 0 }
}

/**
 * Carga los datos de demo del tenant. Hay que llamarla dentro de runWithTenant y con el tenant vacío
 * (resetDemoTenant lo vacía antes). Devuelve cuántos documentos creó de cada tipo.
 */
export async function seedDemoData(config, { now = new Date(), bcryptRounds = 10 } = {}) {
  const rand = rng(config.tenantId)
  const { margin, flow, loyal } = config.modules
  const users = await seedUsers(config, bcryptRounds)
  const summary = { users: users.length }

  if (margin || flow) {
    const catalog = await seedCatalog(config, { now, rand })
    Object.assign(summary, {
      ingredients: catalog.ingredients.length,
      recipes: catalog.recipes.length,
      priceSnapshots: catalog.snapshotPurchases.length
    })
    if (flow) Object.assign(summary, await seedFlow(config, { now, rand, users, catalog }))
  }
  if (loyal) Object.assign(summary, await seedLoyal(config, { now, rand, users }))
  return summary
}

// ── Reinicio ────────────────────────────────────────────────────────────────

/** Solo los tenants de demo se reinician: plan "demo" y un id que empieza con "demo". Los dos, por seguridad. */
export const isDemoTenant = (doc) => doc?.config?.plan === 'demo' && /^demo/.test(doc.tenantId ?? '')

const DEMO_VIEW = { margin: 'margin:read', flow: 'flow:read', loyal: 'loyal:stamp' }

/** Accesos rápidos del login (solo roles con algo que ver). En un cliente real devuelve undefined. */
export function demoAccess(config) {
  if (!isDemoTenant({ tenantId: config.tenantId, config })) return
  const users = DEMO_USERS.filter(([, , role]) =>
    Object.entries(DEMO_VIEW).some(([id, perm]) => config.modules[id] && hasPermission(role, perm))
  ).map(([local, , role]) => ({ role, email: demoEmail(config.tenantId, local) }))
  return { password: DEMO_PASSWORD, pin: DEMO_PIN, users }
}

/**
 * Borra todos los datos del tenant de demo y los vuelve a cargar. Los datos de los clientes reales
 * no se tocan nunca: si el tenant no es de demo, falla sin borrar nada.
 */
export async function resetDemoTenant(tenantId, opts = {}) {
  if (typeof tenantId !== 'string' || !tenantId) throw new Error('Falta el tenantId')
  const doc = await Tenant.findOne({ tenantId }).lean()
  if (!doc) throw new Error(`No existe el tenant "${tenantId}"`)
  if (!isDemoTenant(doc)) {
    throw new Error(`"${tenantId}" no es un tenant de demo (plan "demo" e id que empiece con "demo"): no se toca`)
  }
  const config = parseTenantConfig(doc.config)
  // Con el aislamiento apagado el filtro por tenantId tiene que ser explícito: sin él se borraría todo.
  await bypassTenantScope(async () => {
    for (const Model of DEMO_MODELS) await Model.deleteMany({ tenantId })
  })
  return await runWithTenant(tenantId, () => seedDemoData(config, opts))
}

/** Alta de un tenant de demo con sus datos. `spec` es un elemento de DEMO_TENANTS (o algo parecido). */
export async function createDemoTenant(spec, opts = {}) {
  await bypassTenantScope(() => createTenant({ ...spec, plan: 'demo' }))
  return await resetDemoTenant(spec.tenantId, opts)
}
