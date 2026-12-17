// Endpoints /api/public/loyal: la tarjeta del cliente, sin login. El código de la tarjeta es
// el secreto: quien lo tiene ve y edita esa tarjeta, y nada más (ADR 0005).
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import AuditLog from '../models/AuditLog.js'
import { requireModule } from '../middlewares/rbac.js'
import { tenantFromHeader } from '../middlewares/tenantScope.js'
import { getCard, requestErasure, setConsent, updateCustomer } from '../services/loyal.service.js'

const router = Router()

router.use(
  rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }),
  tenantFromHeader,
  requireModule('loyal')
)

const code = z.string().trim().min(4).max(30)
const changesBody = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.literal(''), z.string().trim().email().max(120)]).optional()
})
const consentBody = z.object({ granted: z.boolean() })
const erasureBody = z.object({ note: z.string().trim().max(300).optional() })

const rules = (req) => req.tenant.config.rules.loyal
const notFound = (res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Tarjeta no encontrada' })
const audit = (action, entityId, meta) =>
  AuditLog.create({ action, entity: 'Customer', entityId, meta: { ...meta, by: 'card' } })

router.get('/card/:code', async (req, res) => {
  const card = await getCard(code.parse(req.params.code), rules(req))
  if (!card) return notFound(res)
  res.json(card)
})

// Rectificación: se aplica al instante y queda registrada.
router.patch('/card/:code', async (req, res) => {
  const c = code.parse(req.params.code)
  const out = await updateCustomer({ code: c }, changesBody.parse(req.body), { source: 'card' })
  if (!out) return notFound(res)
  await audit('loyal.customer.update', String(out.customer._id), { fields: out.touched })
  res.json(await getCard(c, rules(req)))
})

router.post('/card/:code/consent', async (req, res) => {
  const c = code.parse(req.params.code)
  const { granted } = consentBody.parse(req.body)
  const customer = await setConsent({ code: c }, granted, { source: 'card' })
  if (!customer) return notFound(res)
  await audit('loyal.consent', String(customer._id), { granted })
  res.json(await getCard(c, rules(req)))
})

// Supresión: queda un pedido con plazo de 5 días hábiles; lo atiende el dueño.
router.post('/card/:code/erasure', async (req, res) => {
  const c = code.parse(req.params.code)
  const { note } = erasureBody.parse(req.body ?? {})
  const request = await requestErasure(c, { note })
  if (!request) return notFound(res)
  await audit('loyal.erasure.request', String(request.customerId))
  res.status(201).json(await getCard(c, rules(req)))
})

export default router