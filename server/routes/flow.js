// Endpoints /api/flow: conteos, stock teórico, desvíos y mermas
import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import AuditLog from '../models/AuditLog.js'
import { WASTE_TYPES } from '../models/WasteLog.js'
import { requirePermission } from '../middlewares/rbac.js'
import {
  createCount,
  createWaste,
  getStock,
  getVariance,
  listCounts,
  listWaste
} from '../services/flow.service.js'

const router = Router()
const read = requirePermission('flow:read')
const write = requirePermission('flow:write')
const DAY_MS = 24 * 60 * 60 * 1000

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Id inválido')
const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Fecha inválida')
  .transform((v) => new Date(v))

const countsQuery = z.object({
  branchId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  skip: z.coerce.number().int().min(0).default(0)
})
const varianceQuery = z.object({
  branchId: z.string().optional(),
  countId: objectId.optional()
})
const stockQuery = z.object({ branchId: z.string().optional() })
const wasteQuery = z.object({
  branchId: z.string().optional(),
  type: z.enum(WASTE_TYPES).optional(),
  days: z.coerce.number().int().min(1).max(3650).default(30),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  skip: z.coerce.number().int().min(0).default(0)
})

const countBody = z.object({
  branchId: z.string().optional(),
  warehouse: z.string().optional(),
  countedAt: isoDate.optional(),
  note: z.string().max(500).optional(),
  lines: z
    .array(z.object({ ingredientId: objectId, quantity: z.number().min(0) }))
    .min(1)
    .max(1000)
    .refine((ls) => new Set(ls.map((l) => l.ingredientId)).size === ls.length, 'Hay insumos repetidos')
})
const wasteBody = z.object({
  branchId: z.string().optional(),
  shift: z.string().optional(),
  warehouse: z.string().optional(),
  date: isoDate.optional(),
  ingredientId: objectId,
  quantity: z.number().positive(),
  type: z.enum(WASTE_TYPES),
  note: z.string().max(500).optional()
})

const flowRules = (req) => req.tenant.config.rules.flow
const invalid = (res, status, message) => res.status(status).json({ code: 'INVALID', message })

// Sucursales permitidas: un JWT sin branchIds puede usarlas todas (igual que en el cliente).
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
  if (!branch) invalid(res, 422, 'Indicá una sucursal válida')
  return branch
}

router.get('/counts', read, async (req, res) => {
  const q = countsQuery.parse(req.query)
  const branch = branchFrom(req, res, q.branchId)
  if (!branch) return
  res.json(await listCounts(branch.id, q))
})

router.post('/counts', write, async (req, res) => {
  const body = countBody.parse(req.body)
  const branch = branchFrom(req, res, body.branchId)
  if (!branch) return
  if (body.warehouse && !flowRules(req).warehouses.includes(body.warehouse)) {
    return invalid(res, 422, 'Depósito inexistente')
  }
  const doc = await createCount({ ...body, branchId: branch.id }, req.auth.userId)
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'flow.count.create',
    entity: 'StockCount',
    entityId: String(doc._id),
    meta: { branchId: branch.id, lines: doc.lines.length }
  })
  res.status(201).json({ id: String(doc._id), countedAt: doc.countedAt, lines: doc.lines.length })
})

router.get('/variance', read, async (req, res) => {
  const q = varianceQuery.parse(req.query)
  const branch = branchFrom(req, res, q.branchId)
  if (!branch) return
  const result = await getVariance(flowRules(req), { branchId: branch.id, countId: q.countId })
  if (!result) return res.status(404).json({ code: 'NOT_FOUND', message: 'Conteo no encontrado' })
  res.json(result)
})

router.get('/stock', read, async (req, res) => {
  const q = stockQuery.parse(req.query)
  const branch = branchFrom(req, res, q.branchId)
  if (!branch) return
  res.json(await getStock(branch.id))
})

router.get('/waste', read, async (req, res) => {
  const q = wasteQuery.parse(req.query)
  const branch = branchFrom(req, res, q.branchId)
  if (!branch) return
  const to = new Date()
  const from = new Date(to.getTime() - q.days * DAY_MS)
  res.json(
    await listWaste(flowRules(req), {
      branchId: branch.id,
      type: q.type,
      from,
      to,
      limit: q.limit,
      skip: q.skip
    })
  )
})

router.post('/waste', write, async (req, res) => {
  const body = wasteBody.parse(req.body)
  const branch = branchFrom(req, res, body.branchId)
  if (!branch) return
  if (body.warehouse && !flowRules(req).warehouses.includes(body.warehouse)) {
    return invalid(res, 422, 'Depósito inexistente')
  }
  if (body.shift && !branch.shifts.includes(body.shift)) {
    return invalid(res, 422, 'Turno inexistente')
  }
  const doc = await createWaste({ ...body, branchId: branch.id }, req.auth.userId)
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'flow.waste.create',
    entity: 'WasteLog',
    entityId: String(doc._id),
    meta: { branchId: branch.id, type: doc.type, cost: doc.cost }
  })
  res.status(201).json({ id: String(doc._id), date: doc.date, quantity: doc.quantity, cost: doc.cost })
})

export default router