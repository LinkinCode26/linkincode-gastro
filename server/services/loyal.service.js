// Lógica de negocio: loyal (GastroLoyal). Tarjeta de sellos, canje, inactivos, campañas y
// pedidos de supresión de datos (Ley 25.326, ADR 0005).
// Las funciones puras no tocan la base. Las async corren dentro del contexto de un tenant.
// No importa nada de margin ni de flow (ADR 0002): solo usa el núcleo.
import crypto from 'node:crypto'
import Customer from '../models/Customer.js'
import StampEvent from '../models/StampEvent.js'
import Campaign from '../models/Campaign.js'
import ErasureRequest from '../models/ErasureRequest.js'
import { toNameKey } from '../models/Ingredient.js'

export const CONSENT_VERSION = 'v1' // subir si cambia loyal.consentText en es-AR.js
export const CODE_LENGTH = 10
export const ERASURE_BUSINESS_DAYS = 5
export const MAX_RECIPIENTS = 2000

const DAY_MS = 24 * 60 * 60 * 1000
const AR_OFFSET_MS = 3 * 60 * 60 * 1000 // Argentina: UTC-3, sin horario de verano
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // sin I, L, O, 0 ni 1

const httpError = (status, message) => Object.assign(new Error(message), { status })
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// ── Funciones puras ─────────────────────────────────────────────────────────

export const generateCardCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('')

/** Lo que escribe o escanea el cajero: mayúsculas, sin guiones ni espacios. */
export const normalizeCode = (raw) =>
  String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')

/**
 * Teléfono argentino a 549 + característica + número (13 dígitos). Devuelve null si no se entiende.
 * Se espera sin 0 ni 15: "11 2345-6789" o "+54 9 11 2345 6789".
 */
export function normalizePhone(raw) {
  let d = String(raw ?? '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('54')) {
    if (!d.startsWith('549')) d = `549${d.slice(2)}`
  } else {
    d = d.replace(/^0+/, '')
    if (d.length !== 10) return null
    d = `549${d}`
  }
  return d.length === 13 ? d : null
}

/** Suma días hábiles (sin sábados ni domingos). No conoce feriados: el plazo sale más corto, nunca más largo. */
export function addBusinessDays(from, days) {
  let d = new Date(from)
  let left = days
  while (left > 0) {
    d = new Date(d.getTime() + DAY_MS)
    const weekday = new Date(d.getTime() - AR_OFFSET_MS).getUTCDay() // 0 dom … 6 sáb, hora de Argentina
    if (weekday !== 0 && weekday !== 6) left--
  }
  return d
}

/** Primer instante del mes calendario en Argentina (la meta de reactivados es mensual). */
export function monthStart(now = new Date()) {
  const ar = new Date(now.getTime() - AR_OFFSET_MS)
  return new Date(Date.UTC(ar.getUTCFullYear(), ar.getUTCMonth(), 1) + AR_OFFSET_MS)
}

export const isInactive = (lastVisitAt, inactiveDays, now = new Date()) =>
  !!lastVisitAt && now.getTime() - new Date(lastVisitAt).getTime() > inactiveDays * DAY_MS

export const isTooSoon = (lastStampAt, cooldownMinutes, now = new Date()) =>
  cooldownMinutes > 0 &&
  !!lastStampAt &&
  now.getTime() - new Date(lastStampAt).getTime() < cooldownMinutes * 60_000

/** Un sello más. Al llegar a `stampsPerReward` suma un premio y el contador vuelve a empezar. */
export function applyStamp(c, { stampsPerReward, inactiveDays, now = new Date() }) {
  const reactivated = isInactive(c.lastVisitAt, inactiveDays, now)
  let stamps = c.stamps + 1
  let rewardsAvailable = c.rewardsAvailable
  let earnedReward = false
  while (stamps >= stampsPerReward) {
    stamps -= stampsPerReward
    rewardsAvailable += 1
    earnedReward = true
  }
  return {
    stamps,
    totalStamps: c.totalStamps + 1,
    rewardsAvailable,
    lastStampAt: now,
    lastVisitAt: now,
    reactivated,
    earnedReward
  }
}

// ── Vistas ──────────────────────────────────────────────────────────────────

export const staffView = (c, loyal, now = new Date()) => ({
  id: String(c._id),
  name: c.name,
  phone: c.phone ?? null,
  email: c.email ?? null,
  cardCode: c.cardCode,
  stamps: c.stamps,
  stampsPerReward: loyal.stampsPerReward,
  totalStamps: c.totalStamps,
  rewardsAvailable: c.rewardsAvailable,
  rewardsRedeemed: c.rewardsRedeemed,
  lastVisitAt: c.lastVisitAt,
  lastStampAt: c.lastStampAt ?? null,
  marketingOptIn: c.marketingOptIn,
  inactive: isInactive(c.lastVisitAt, loyal.inactiveDays, now)
})

export const cardView = (c, loyal, erasure = null) => ({
  code: c.cardCode,
  name: c.name,
  phone: c.phone ?? null,
  email: c.email ?? null,
  stamps: c.stamps,
  stampsPerReward: loyal.stampsPerReward,
  rewardsAvailable: c.rewardsAvailable,
  marketingOptIn: c.marketingOptIn,
  erasureRequest: erasure ? { receivedAt: erasure.receivedAt, dueAt: erasure.dueAt } : null
})

const campaignView = (c) => ({
  id: String(c._id),
  name: c.name,
  channel: c.channel,
  audience: c.audience,
  message: c.message,
  createdAt: c.createdAt,
  total: c.recipients.length,
  sent: c.recipients.filter((r) => r.sentAt).length
})

// ── Con base de datos (siempre dentro del contexto de un tenant) ────────────

const findTarget = ({ code, customerId }) =>
  customerId ? Customer.findById(customerId) : Customer.findOne({ cardCode: normalizeCode(code) })

/** Dos escaneos a la vez sobre la misma tarjeta: el segundo reintenta sobre el dato nuevo. */
async function retryOnConflict(fn, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn()
    } catch (err) {
      if (err?.name !== 'VersionError') throw err
      if (attempt >= tries) throw httpError(409, 'La tarjeta se estaba usando en otro lado: probá de nuevo')
    }
  }
}

function duplicateError(err) {
  if (err?.code !== 11000) return err
  return httpError(
    409,
    err.keyPattern?.email ? 'Ya existe un cliente con ese correo' : 'Ya existe un cliente con ese teléfono'
  )
}

function pushConsent(c, granted, source, userId) {
  c.marketingOptIn = granted
  c.consentLog.push({ granted, at: new Date(), source, textVersion: CONSENT_VERSION, userId })
}

export async function registerCustomer(input, { branchId, userId, now = new Date() }) {
  const phone = input.phone ? normalizePhone(input.phone) : undefined
  if (input.phone && !phone) {
    throw httpError(422, 'Teléfono inválido: escribilo con característica, sin 0 ni 15')
  }
  const email = input.email || undefined
  const consent = input.marketingConsent === true
  if (consent && !phone && !email) {
    throw httpError(422, 'Para recibir novedades hace falta un teléfono o un correo')
  }
  const base = {
    name: input.name,
    phone,
    email,
    branchId,
    lastVisitAt: now, // registrarse cuenta como visita
    marketingOptIn: consent,
    consentLog: consent
      ? [{ granted: true, at: now, source: 'counter', textVersion: CONSENT_VERSION, userId }]
      : []
  }
  for (let i = 0; i < 5; i++) {
    try {
      return await Customer.create({ ...base, cardCode: generateCardCode() })
    } catch (err) {
      if (err?.code === 11000 && err.keyPattern?.cardCode) continue // código repetido: se sortea otro
      throw duplicateError(err)
    }
  }
  throw new Error('No se pudo generar un código de tarjeta')
}

export async function searchCustomers(loyal, { q, limit = 20 } = {}) {
  const text = String(q ?? '').trim()
  let filter = {}
  if (text) {
    const digits = text.replace(/\D/g, '')
    const code = normalizeCode(text)
    const or = [{ nameKey: { $regex: escapeRegex(toNameKey(text)) } }]
    if (digits.length >= 4) or.push({ phone: { $regex: escapeRegex(digits) } })
    if (code.length === CODE_LENGTH) or.push({ cardCode: code })
    filter = { $or: or }
  }
  const docs = await Customer.find(filter)
    .sort(text ? { name: 1 } : { lastVisitAt: -1 })
    .limit(limit)
    .lean()
  return { items: docs.map((c) => staffView(c, loyal)) }
}

/** Rectificación: el cliente (desde su tarjeta) o el mostrador corrigen los datos al instante. */
export async function updateCustomer(target, changes, { userId, source = 'staff' }) {
  return await retryOnConflict(async () => {
    const c = await findTarget(target)
    if (!c) return null
    const touched = []
    if (changes.name !== undefined) {
      c.name = changes.name
      touched.push('name')
    }
    if (changes.phone !== undefined) {
      if (changes.phone === '') c.phone = undefined
      else {
        const phone = normalizePhone(changes.phone)
        if (!phone) throw httpError(422, 'Teléfono inválido: escribilo con característica, sin 0 ni 15')
        c.phone = phone
      }
      touched.push('phone')
    }
    if (changes.email !== undefined) {
      c.email = changes.email === '' ? undefined : changes.email
      touched.push('email')
    }
    // Sin ningún contacto no se puede seguir enviando novedades: se da de baja.
    if (c.marketingOptIn && !c.phone && !c.email) pushConsent(c, false, source, userId)
    try {
      await c.save()
    } catch (err) {
      throw duplicateError(err)
    }
    return { customer: c, touched }
  })
}

export async function setConsent(target, granted, { source, userId }) {
  return await retryOnConflict(async () => {
    const c = await findTarget(target)
    if (!c) return null
    if (granted && !c.phone && !c.email) {
      throw httpError(422, 'Para recibir novedades hace falta un teléfono o un correo')
    }
    if (c.marketingOptIn !== granted) {
      pushConsent(c, granted, source, userId)
      await c.save()
    }
    return c
  })
}

export async function addStamp(target, { branchId, userId, loyal, now = new Date() }) {
  return await retryOnConflict(async () => {
    const c = await findTarget(target)
    if (!c) return null
    if (isTooSoon(c.lastStampAt, loyal.stampCooldownMinutes, now)) {
      throw httpError(409, 'A esta tarjeta ya se le cargó un sello hace pocos minutos')
    }
    const { reactivated, earnedReward, ...fields } = applyStamp(c, {
      stampsPerReward: loyal.stampsPerReward,
      inactiveDays: loyal.inactiveDays,
      now
    })
    c.set(fields)
    await c.save()
    await StampEvent.create({ customerId: c._id, branchId, type: 'stamp', reactivated, at: now, userId })
    return { customer: c.toObject(), earnedReward, reactivated }
  })
}

export async function redeemReward(target, { branchId, userId, loyal, now = new Date() }) {
  return await retryOnConflict(async () => {
    const c = await findTarget(target)
    if (!c) return null
    if (c.rewardsAvailable < 1) throw httpError(409, 'Este cliente no tiene premios para canjear')
    const reactivated = isInactive(c.lastVisitAt, loyal.inactiveDays, now)
    c.rewardsAvailable -= 1
    c.rewardsRedeemed += 1
    c.lastVisitAt = now
    await c.save()
    await StampEvent.create({ customerId: c._id, branchId, type: 'redeem', reactivated, at: now, userId })
    return { customer: c.toObject(), earnedReward: false, reactivated }
  })
}

export async function getCard(code, loyal) {
  const c = await Customer.findOne({ cardCode: normalizeCode(code) }).lean()
  if (!c) return null
  const erasure = await ErasureRequest.findOne({ customerId: c._id, status: 'open' }).lean()
  return cardView(c, loyal, erasure)
}

export async function listInactive(loyal, { limit = 50, skip = 0, now = new Date() } = {}) {
  const filter = { lastVisitAt: { $lt: new Date(now.getTime() - loyal.inactiveDays * DAY_MS) } }
  const [docs, total, withConsent] = await Promise.all([
    Customer.find(filter).sort({ lastVisitAt: 1 }).skip(skip).limit(limit).lean(),
    Customer.countDocuments(filter),
    Customer.countDocuments({ ...filter, marketingOptIn: true })
  ])
  return {
    items: docs.map((c) => ({
      ...staffView(c, loyal, now),
      daysSince: Math.floor((now.getTime() - new Date(c.lastVisitAt).getTime()) / DAY_MS)
    })),
    total,
    withConsent,
    inactiveDays: loyal.inactiveDays
  }
}

/** Lo que mira el cron diario. */
export async function getAlerts(loyal, now = new Date()) {
  const inactive = { lastVisitAt: { $lt: new Date(now.getTime() - loyal.inactiveDays * DAY_MS) } }
  const [inactiveCount, inactiveWithConsent, overdueRequests] = await Promise.all([
    Customer.countDocuments(inactive),
    Customer.countDocuments({ ...inactive, marketingOptIn: true }),
    ErasureRequest.countDocuments({ status: 'open', dueAt: { $lt: now } })
  ])
  return { inactive: inactiveCount, inactiveWithConsent, overdueRequests }
}

/** KPIs del tablero (hasta 4) y datos para los avisos. */
export async function getSummary(loyal, now = new Date()) {
  const from = monthStart(now)
  const [alerts, customers, optedIn, stamps, redeems, reactivated, openRequests] = await Promise.all([
    getAlerts(loyal, now),
    Customer.countDocuments(),
    Customer.countDocuments({ marketingOptIn: true }),
    StampEvent.countDocuments({ type: 'stamp', at: { $gte: from } }),
    StampEvent.countDocuments({ type: 'redeem', at: { $gte: from } }),
    StampEvent.countDocuments({ reactivated: true, at: { $gte: from } }),
    ErasureRequest.countDocuments({ status: 'open' })
  ])
  return {
    customers,
    optedIn,
    inactive: alerts.inactive,
    inactiveDays: loyal.inactiveDays,
    stamps,
    redeems,
    reactivated,
    reactivationGoal: loyal.monthlyReactivationGoal,
    openRequests,
    overdueRequests: alerts.overdueRequests
  }
}

// ── Campañas ────────────────────────────────────────────────────────────────

const audienceFilter = (audience, loyal, now) =>
  audience === 'inactive'
    ? { lastVisitAt: { $lt: new Date(now.getTime() - loyal.inactiveDays * DAY_MS) } }
    : audience === 'rewardPending'
      ? { rewardsAvailable: { $gte: 1 } }
      : {}

/** Solo entran clientes con consentimiento vigente y con el contacto del canal elegido. */
export async function createCampaign(input, { loyal, userId, now = new Date() }) {
  const filter = {
    marketingOptIn: true,
    [input.channel === 'email' ? 'email' : 'phone']: { $type: 'string' },
    ...audienceFilter(input.audience, loyal, now)
  }
  const found = await Customer.find(filter, '_id').limit(MAX_RECIPIENTS + 1).lean()
  if (!found.length) {
    throw httpError(422, 'No hay clientes para esta campaña: solo se incluye a quienes aceptaron novedades')
  }
  if (found.length > MAX_RECIPIENTS) {
    throw httpError(422, `Una campaña admite hasta ${MAX_RECIPIENTS} destinatarios: elegí un grupo más chico`)
  }
  const doc = await Campaign.create({
    ...input,
    recipients: found.map((c) => ({ customerId: c._id })),
    userId
  })
  return campaignView(doc.toObject())
}

export async function listCampaigns() {
  const docs = await Campaign.find().sort({ createdAt: -1 }).limit(50).lean()
  return { items: docs.map(campaignView) }
}

/**
 * Detalle con los contactos. La baja se respeta al momento de enviar: quien retiró el
 * consentimiento (o ya no existe, o perdió el contacto) sale como excluido y sin datos.
 */
export async function getCampaign(id) {
  const campaign = await Campaign.findById(id).lean()
  if (!campaign) return null
  const customers = await Customer.find({ _id: { $in: campaign.recipients.map((r) => r.customerId) } }).lean()
  const byId = new Map(customers.map((c) => [String(c._id), c]))
  const contactField = campaign.channel === 'email' ? 'email' : 'phone'
  const recipients = campaign.recipients.map((r) => {
    const c = byId.get(String(r.customerId))
    const sentAt = r.sentAt ?? null
    if (!c || !c.marketingOptIn || !c[contactField]) {
      return { customerId: String(r.customerId), excluded: true, sentAt }
    }
    return {
      customerId: String(c._id),
      name: c.name,
      phone: c.phone ?? null,
      email: c.email ?? null,
      cardCode: c.cardCode,
      excluded: false,
      sentAt
    }
  })
  return { ...campaignView(campaign), recipients }
}

export async function markRecipientSent(campaignId, customerId) {
  const res = await Campaign.updateOne(
    { _id: campaignId, recipients: { $elemMatch: { customerId, sentAt: null } } },
    { $set: { 'recipients.$.sentAt': new Date() } }
  )
  if (res.matchedCount) return true
  return !!(await Campaign.exists({ _id: campaignId, 'recipients.customerId': customerId }))
}

// ── Supresión de datos (Ley 25.326, art. 16) ────────────────────────────────

export async function requestErasure(code, { note, now = new Date() } = {}) {
  const c = await Customer.findOne({ cardCode: normalizeCode(code) }, '_id').lean()
  if (!c) return null
  const open = await ErasureRequest.findOne({ customerId: c._id, status: 'open' })
  if (open) return open
  return await ErasureRequest.create({
    customerId: c._id,
    note,
    receivedAt: now,
    dueAt: addBusinessDays(now, ERASURE_BUSINESS_DAYS)
  })
}

export async function listRequests({ status } = {}, now = new Date()) {
  const docs = await ErasureRequest.find(status ? { status } : {})
    .sort(status === 'open' ? { dueAt: 1 } : { receivedAt: -1 })
    .limit(200)
    .lean()
  const customers = await Customer.find({ _id: { $in: docs.map((d) => d.customerId) } }, 'name phone email').lean()
  const byId = new Map(customers.map((c) => [String(c._id), c]))
  return {
    items: docs.map((d) => {
      const c = byId.get(String(d.customerId))
      return {
        id: String(d._id),
        status: d.status,
        note: d.note ?? null,
        receivedAt: d.receivedAt,
        dueAt: d.dueAt,
        resolvedAt: d.resolvedAt ?? null,
        resolution: d.resolution ?? null,
        overdue: d.status === 'open' && new Date(d.dueAt) < now,
        customer: c ? { id: String(c._id), name: c.name, phone: c.phone ?? null, email: c.email ?? null } : null
      }
    })
  }
}

export async function rejectRequest(id, { reason, userId, now = new Date() }) {
  return await ErasureRequest.findOneAndUpdate(
    { _id: id, status: 'open' },
    { $set: { status: 'rejected', resolvedAt: now, resolution: reason, resolvedBy: userId } },
    { new: true }
  ).lean()
}

/**
 * Borra al cliente por completo (datos de contacto y consentimientos), lo saca de las campañas
 * y cierra sus pedidos abiertos sin dejar el texto que escribió. Los StampEvent quedan: no
 * tienen datos personales y ya no hay con qué ligarlos a alguien.
 */
export async function eraseCustomer(id, { userId, now = new Date() }) {
  const gone = await Customer.deleteOne({ _id: id })
  if (!gone.deletedCount) return null
  await ErasureRequest.updateMany(
    { customerId: id, status: 'open' },
    {
      $set: { status: 'done', resolvedAt: now, resolution: 'Datos eliminados', resolvedBy: userId },
      $unset: { note: '' }
    }
  )
  await Campaign.updateMany({ 'recipients.customerId': id }, { $pull: { recipients: { customerId: id } } })
  return { id: String(id) }
}