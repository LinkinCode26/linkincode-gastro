// Endpoints /api/margin: costo por plato, historial de precios, simulador, alertas y KPIs
import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import { requirePermission } from '../middlewares/rbac.js'
import {
  buildAlerts,
  getDish,
  getDishHistory,
  getIngredientHistory,
  getSummary,
  listDishes,
  runSimulation
} from '../services/margin.service.js'

const router = Router()
const read = requirePermission('margin:read')
const simulate = requirePermission('margin:simulate')

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Id inválido')
const notFound = (res, what) =>
  res.status(404).json({ code: 'NOT_FOUND', message: `${what} no encontrado` })

const listQuery = z.object({
  q: z.string().trim().optional(),
  status: z.enum(['healthy', 'tight', 'review', 'critical', 'incomplete']).optional(),
  belowTarget: z.enum(['true', 'false']).optional(),
  sort: z.enum(['margin', 'marginDesc', 'cost', 'name']).default('margin'),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  skip: z.coerce.number().int().min(0).default(0)
})

const simulateBody = z.object({
  changes: z
    .array(
      z
        .object({
          ingredientId: objectId,
          percent: z.number().min(-100).max(1000).optional(),
          unitCost: z.number().min(0).optional()
        })
        .refine((c) => (c.percent === undefined) !== (c.unitCost === undefined), {
          message: 'Indicá percent o unitCost (uno solo)'
        })
    )
    .min(1)
    .max(50)
})

const marginRules = (req) => req.tenant.config.rules.margin

router.get('/dishes', read, async (req, res) => {
  res.json(await listDishes(marginRules(req), listQuery.parse(req.query)))
})

router.get('/dishes/:id', read, async (req, res) => {
  const dish = await getDish(marginRules(req), objectId.parse(req.params.id))
  if (!dish) return notFound(res, 'Plato')
  res.json(dish)
})

router.get('/dishes/:id/history', read, async (req, res) => {
  const history = await getDishHistory(objectId.parse(req.params.id))
  if (!history) return notFound(res, 'Plato')
  res.json(history)
})

router.get('/ingredients/:id/history', read, async (req, res) => {
  const days = z.coerce.number().int().min(1).max(3650).optional().parse(req.query.days)
  const history = await getIngredientHistory(objectId.parse(req.params.id), days)
  if (!history) return notFound(res, 'Insumo')
  res.json(history)
})

router.get('/summary', read, async (req, res) => {
  res.json(await getSummary(marginRules(req)))
})

router.get('/alerts', read, async (req, res) => {
  res.json(await buildAlerts(marginRules(req)))
})

router.post('/simulate', simulate, async (req, res) => {
  const { changes } = simulateBody.parse(req.body)
  res.json(await runSimulation(marginRules(req), changes))
})

export default router