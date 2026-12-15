// Esquema Mongoose: ImportBatch. Garantiza que el mismo archivo no se confirme dos veces.
import mongoose from 'mongoose'

const importBatchSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['purchases', 'sales', 'recipes'], required: true },
    fileHash: { type: String, required: true },
    fileName: String,
    rows: { type: Number, default: 0 },
    branchId: String,
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
)
importBatchSchema.index({ tenantId: 1, type: 1, fileHash: 1 }, { unique: true })

export default mongoose.models.ImportBatch || mongoose.model('ImportBatch', importBatchSchema)
