// Esquema Mongoose: AuditLog (solo se agrega)
import mongoose from 'mongoose'
import { makeAppendOnly } from '../core/immutable.js'

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  action: { type: String, required: true },
  entity: String,
  entityId: String,
  meta: mongoose.Schema.Types.Mixed,
  at: { type: Date, default: Date.now }
})
auditLogSchema.index({ tenantId: 1, at: -1 })
makeAppendOnly(auditLogSchema)

export default mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema)
