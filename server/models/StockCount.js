// Esquema Mongoose: StockCount. Conteo físico en unidad base (g, ml, u). Solo se agrega.
import mongoose from 'mongoose'
import { makeAppendOnly } from '../core/immutable.js'

const lineSchema = new mongoose.Schema(
  {
    ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    quantity: { type: Number, required: true, min: 0 }
  },
  { _id: false }
)

const stockCountSchema = new mongoose.Schema(
  {
    branchId: { type: String, required: true },
    warehouse: String,
    countedAt: { type: Date, required: true, default: Date.now },
    lines: { type: [lineSchema], default: [] },
    note: String,
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
)
stockCountSchema.index({ tenantId: 1, branchId: 1, countedAt: -1 })
makeAppendOnly(stockCountSchema)

export default mongoose.models.StockCount || mongoose.model('StockCount', stockCountSchema)