// Esquema Mongoose: Sale (una línea de venta)
import mongoose from 'mongoose'

const saleSchema = new mongoose.Schema(
  {
    branchId: { type: String, required: true },
    shift: String,
    date: { type: Date, required: true },
    itemName: { type: String, required: true },
    externalCode: String,
    recipeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe' },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true },
    importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'ImportBatch' }
  },
  { timestamps: true }
)
saleSchema.index({ tenantId: 1, branchId: 1, date: -1 })
saleSchema.index({ tenantId: 1, recipeId: 1, date: -1 })

export default mongoose.models.Sale || mongoose.model('Sale', saleSchema)
