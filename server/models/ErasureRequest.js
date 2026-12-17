// Esquema Mongoose: ErasureRequest. Pedido de supresión de datos (Ley 25.326, art. 16).
// Sobrevive al cliente borrado, por eso no guarda datos personales: `note` se borra al resolver.
import mongoose from 'mongoose'

const erasureRequestSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    note: { type: String, maxlength: 300 },
    status: { type: String, enum: ['open', 'done', 'rejected'], default: 'open' },
    receivedAt: { type: Date, required: true, default: Date.now },
    dueAt: { type: Date, required: true }, // 5 días hábiles desde receivedAt
    resolvedAt: Date,
    resolution: String,
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
)
erasureRequestSchema.index({ tenantId: 1, status: 1, dueAt: 1 })
erasureRequestSchema.index({ tenantId: 1, customerId: 1, status: 1 })

export default mongoose.models.ErasureRequest || mongoose.model('ErasureRequest', erasureRequestSchema)