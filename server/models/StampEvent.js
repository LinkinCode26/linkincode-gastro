// Esquema Mongoose: StampEvent. Sellos y canjes (solo se agrega). No guarda datos personales:
// al borrar al cliente, sus eventos quedan sin forma de ligarlos a una persona (ADR 0005).
import mongoose from 'mongoose'
import { makeAppendOnly } from '../core/immutable.js'

const stampEventSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  branchId: String,
  type: { type: String, enum: ['stamp', 'redeem'], required: true },
  reactivated: { type: Boolean, default: false }, // el cliente estaba inactivo y volvió
  at: { type: Date, required: true, default: Date.now },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
})
stampEventSchema.index({ tenantId: 1, at: -1 })
stampEventSchema.index({ tenantId: 1, customerId: 1, at: -1 })
makeAppendOnly(stampEventSchema)

export default mongoose.models.StampEvent || mongoose.model('StampEvent', stampEventSchema)