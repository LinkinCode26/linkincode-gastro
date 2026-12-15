// Esquema Mongoose: PriceSnapshot. Historial de costos inmutable (solo se agrega).
import mongoose from 'mongoose'
import { makeAppendOnly } from '../core/immutable.js'

const priceSnapshotSchema = new mongoose.Schema({
  ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
  unitCost: { type: Number, required: true, min: 0 },
  effectiveAt: { type: Date, required: true },
  source: { type: String, enum: ['import', 'manual'], required: true },
  importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'ImportBatch' }
})
priceSnapshotSchema.index({ tenantId: 1, ingredientId: 1, effectiveAt: -1 })
makeAppendOnly(priceSnapshotSchema)

export default mongoose.models.PriceSnapshot || mongoose.model('PriceSnapshot', priceSnapshotSchema)
