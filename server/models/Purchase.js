// Esquema Mongoose: Purchase (una línea de compra). Cantidad y costo en unidad base.
import mongoose from 'mongoose'

const purchaseSchema = new mongoose.Schema(
  {
    branchId: { type: String, required: true },
    date: { type: Date, required: true },
    supplier: String,
    ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    quantity: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'ImportBatch' }
  },
  { timestamps: true }
)
purchaseSchema.index({ tenantId: 1, branchId: 1, date: -1 })
purchaseSchema.index({ tenantId: 1, ingredientId: 1, date: -1 })

export default mongoose.models.Purchase || mongoose.model('Purchase', purchaseSchema)
