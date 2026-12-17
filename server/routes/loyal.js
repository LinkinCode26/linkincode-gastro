// Endpoints /api/loyal: clientes, sellos, canje, inactivos, campañas y pedidos de datos
import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import AuditLog from '../models/AuditLog.js'
import { requirePermission } from '../middlewares/rbac.js'
import {
  addStamp,
  createCampaign,
  eraseCustomer,
  getCampaign,
  getSummary,
  listCampaigns,
  listInactive,
  listRequests,
  markRecipientSent,
  redeemReward,
  registerCustomer,
  rejectRequest,
  searchCustomers,
  staffView,
  updateCustomer
} from '../services/loyal.service.js'

const router = Router()
const stamp = requirePermission('loyal:stamp') // cajero y dueño
const campaign = requirePermission('loyal:campaign') // dueño
const data = requirePermission('loyal:data') // dueño: eliminar datos y atender pedidos

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Id inválido')
const contact = {
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.literal(''), z.string().trim().email().max(120)]).optional()
}
const registerBody = z.object({
  name: z.string().trim().min(1).max(80),
  ...contact,
  marketingConsent: z.boolean().optional(),
  branchId: z.string().optional()
})
const changesBody = z.object({ name: z.string().trim().min(1).max(80).optional(), ...contact })
const stampBody = z
  .object({
    code: z.string().trim().min(4).max(30).optional(),
    customerId: objectId.optional(),
    branchId: z.string().optional()
  })
  .refine((b) => (b.code === undefined) !== (b.customerId === undefined), 'Indicá code o customerId (uno solo)')
const campaignBody = z.object({
  name: z.string().trim().min(1).max(80),
  channel: z.enum(['whatsapp', 'email']),
  audience: z.enum(['inactive', 'rewardPending', 'all']),
  message: z.string().trim().min(5).max(600)
})
const searchQuery = z.object({
  q: z.string().trim().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
})
const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  skip: z.coerce.number().int().min(0).default(0)
})
const requestsQuery = z.object({ status: z.enum(['open', 'done', 'rejected']).optional() })
const rejectBody = z.object({ reason: z.string().trim().min(3).max(300) })

const loyalRules = (req) => req.tenant.config.rules.loyal
const notFound = (res, what) => res.status(404).json({ code: 'NOT_FOUND', message: `${what} no encontrado` })

// Sucursales permitidas: un JWT sin branchIds puede usarlas todas (igual que en flow).
function branchFrom(req, res, requested) {
  const { branches } = req.tenant.config
  const allowed = req.auth.branchIds.length
    ? branches.filter((b) => req.auth.branchIds.includes(b.id))
    : branches
  const branch = requested
    ? allowed.find((b) => b.id === requested)
    : allowed.length === 1
      ? allowed[0]
      : undefined
  if (!branch) res.status(422).json({ code: 'INVALID', message: 'Indicá una sucursal válida' })
  return branch
}

const audit = (req, action, entityId, meta) =>
  AuditLog.create({ userId: req.auth.userId, action, entity: 'Customer', entityId, meta })

// ── Mostrador ───────────────────────────────────────────────────────────────

router.get('/customers', stamp, async (req, res) => {
  res.json(await searchCustomers(loyalRules(req), searchQuery.parse(req.query)))
})

router.post('/customers', stamp, async (req, res) => {
  const body = registerBody.parse(req.body)
  const branch = branchFrom(req, res, body.branchId)
  if (!branch) return
  const doc = await registerCustomer(body, { branchId: branch.id, userId: req.auth.userId })
  await audit(req, 'loyal.customer.create', String(doc._id), { consent: doc.marketingOptIn })
  res.status(201).json({ customer: staffView(doc.toObject(), loyalRules(req)) })
})

router.patch('/customers/:id', stamp, async (req, res) => {
  const changes = changesBody.parse(req.body)
  const out = await updateCustomer({ customerId: objectId.parse(req.params.id) }, changes, {
    userId: req.auth.userId,
    source: 'staff'
  })
  if (!out) return notFound(res, 'Cliente')
  await audit(req, 'loyal.customer.update', String(out.customer._id), { fields: out.touched })
  res.json({ customer: staffView(out.customer.toObject(), loyalRules(req)) })
})

router.delete('/customers/:id', data, async (req, res) => {
  const out = await eraseCustomer(objectId.parse(req.params.id), { userId: req.auth.userId })
  if (!out) return notFound(res, 'Cliente')
  await audit(req, 'loyal.customer.erase', out.id)
  res.json({ ok: true })
})

async function stampOrRedeem(req, res, action) {
  const { branchId, ...target } = stampBody.parse(req.body)
  const branch = branchFrom(req, res, branchId)
  if (!branch) return
  const rules = loyalRules(req)
  const out = await action(target, { branchId: branch.id, userId: req.auth.userId, loyal: rules })
  if (!out) return notFound(res, 'Tarjeta')
  res.json({
    customer: staffView(out.customer, rules),
    earnedReward: out.earnedReward,
    reactivated: out.reactivated
  })
}
router.post('/stamps', stamp, (req, res) => stampOrRedeem(req, res, addStamp))
router.post('/stamps/redeem', stamp, (req, res) => stampOrRedeem(req, res, redeemReward))

// ── Inactivos y tablero ─────────────────────────────────────────────────────

router.get('/inactive', campaign, async (req, res) => {
  res.json(await listInactive(loyalRules(req), pageQuery.parse(req.query)))
})

router.get('/summary', campaign, async (req, res) => {
  res.json(await getSummary(loyalRules(req)))
})

// ── Campañas ────────────────────────────────────────────────────────────────

router.get('/campaigns', campaign, async (_req, res) => {
  res.json(await listCampaigns())
})

router.post('/campaigns', campaign, async (req, res) => {
  const out = await createCampaign(campaignBody.parse(req.body), {
    loyal: loyalRules(req),
    userId: req.auth.userId
  })
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'loyal.campaign.create',
    entity: 'Campaign',
    entityId: out.id,
    meta: { channel: out.channel, audience: out.audience, recipients: out.total }
  })
  res.status(201).json(out)
})

router.get('/campaigns/:id', campaign, async (req, res) => {
  const out = await getCampaign(objectId.parse(req.params.id))
  if (!out) return notFound(res, 'Campaña')
  res.json(out)
})

router.post('/campaigns/:id/sent/:customerId', campaign, async (req, res) => {
  const ok = await markRecipientSent(objectId.parse(req.params.id), objectId.parse(req.params.customerId))
  if (!ok) return notFound(res, 'Destinatario')
  res.json({ ok: true })
})

// ── Pedidos de supresión ────────────────────────────────────────────────────

router.get('/requests', data, async (req, res) => {
  res.json(await listRequests(requestsQuery.parse(req.query)))
})

router.post('/requests/:id/reject', data, async (req, res) => {
  const { reason } = rejectBody.parse(req.body)
  const out = await rejectRequest(objectId.parse(req.params.id), { reason, userId: req.auth.userId })
  if (!out) return notFound(res, 'Pedido abierto')
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'loyal.erasure.reject',
    entity: 'ErasureRequest',
    entityId: String(out._id)
  })
  res.json({ ok: true })
})

export default router