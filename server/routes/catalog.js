// Endpoints /api/catalog: insumos y recetas (datos compartidos del núcleo)
import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import Ingredient, { BASE_UNITS } from '../models/Ingredient.js'
import Recipe from '../models/Recipe.js'
import PriceSnapshot from '../models/PriceSnapshot.js'
import AuditLog from '../models/AuditLog.js'
import { requirePermission } from '../middlewares/rbac.js'

const router = Router()
const read = requirePermission('catalog:read')
const write = requirePermission('catalog:write')

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Id inválido')
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const ingredientBody = z.object({
  name: z.string().trim().min(1),
  baseUnit: z.enum(BASE_UNITS),
  yield: z.number().min(0.01).max(1).optional(),
  unitCost: z.number().min(0).optional(),
  active: z.boolean().optional()
})

const recipeBody = z.object({
  name: z.string().trim().min(1),
  externalCode: z.string().optional(),
  category: z.string().optional(),
  salePrice: z.number().min(0).optional(),
  items: z.array(z.object({ ingredientId: objectId, quantity: z.number().min(0) })).optional(),
  active: z.boolean().optional()
})

async function assertIngredientsExist(items = []) {
  const ids = [...new Set(items.map((i) => i.ingredientId))]
  if (ids.length && (await Ingredient.countDocuments({ _id: { $in: ids } })) !== ids.length) {
    const err = new Error('Hay insumos que no existen')
    err.status = 422
    throw err
  }
}

function list(Model) {
  return async (req, res) => {
    const q = String(req.query.q ?? '').trim()
    const filter = q ? { name: { $regex: escapeRegex(q), $options: 'i' } } : {}
    if (req.query.active !== undefined) filter.active = req.query.active !== 'false'
    const limit = Math.min(Number(req.query.limit) || 100, 500)
    const skip = Math.max(Number(req.query.skip) || 0, 0)
    const [items, total] = await Promise.all([
      Model.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
      Model.countDocuments(filter)
    ])
    res.json({ items, total })
  }
}

router.get('/ingredients', read, list(Ingredient))
router.get('/recipes', read, list(Recipe))

router.post('/ingredients', write, async (req, res) => {
  const body = ingredientBody.parse(req.body)
  const doc = await Ingredient.create({
    ...body,
    ...(body.unitCost ? { costUpdatedAt: new Date() } : {})
  })
  if (body.unitCost) {
    await PriceSnapshot.create({
      ingredientId: doc._id,
      unitCost: body.unitCost,
      effectiveAt: new Date(),
      source: 'manual'
    })
  }
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'catalog.ingredient.create',
    entity: 'Ingredient',
    entityId: String(doc._id)
  })
  res.status(201).json(doc)
})

router.patch('/ingredients/:id', write, async (req, res) => {
  const body = ingredientBody.partial().parse(req.body)
  const doc = await Ingredient.findById(objectId.parse(req.params.id))
  if (!doc) return res.status(404).json({ code: 'NOT_FOUND', message: 'Insumo no encontrado' })
  const costChanged = body.unitCost !== undefined && body.unitCost !== doc.unitCost
  doc.set(body)
  if (costChanged) doc.costUpdatedAt = new Date()
  await doc.save()
  if (costChanged) {
    await PriceSnapshot.create({
      ingredientId: doc._id,
      unitCost: doc.unitCost,
      effectiveAt: new Date(),
      source: 'manual'
    })
  }
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'catalog.ingredient.update',
    entity: 'Ingredient',
    entityId: String(doc._id)
  })
  res.json(doc)
})

router.post('/recipes', write, async (req, res) => {
  const body = recipeBody.parse(req.body)
  await assertIngredientsExist(body.items)
  const doc = await Recipe.create(body)
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'catalog.recipe.create',
    entity: 'Recipe',
    entityId: String(doc._id)
  })
  res.status(201).json(doc)
})

router.patch('/recipes/:id', write, async (req, res) => {
  const body = recipeBody.partial().parse(req.body)
  await assertIngredientsExist(body.items)
  const doc = await Recipe.findById(objectId.parse(req.params.id))
  if (!doc) return res.status(404).json({ code: 'NOT_FOUND', message: 'Receta no encontrada' })
  doc.set(body)
  await doc.save()
  await AuditLog.create({
    userId: req.auth.userId,
    action: 'catalog.recipe.update',
    entity: 'Recipe',
    entityId: String(doc._id)
  })
  res.json(doc)
})

export default router
