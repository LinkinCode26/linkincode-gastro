// Esquema Mongoose: Customer (GastroLoyal). Guarda solo lo necesario para la tarjeta de sellos.
// Si el cliente pide la supresión, el documento se borra entero (consentimientos incluidos).
import mongoose from 'mongoose'
import { toNameKey } from './Ingredient.js'

const consentSchema = new mongoose.Schema(
  {
    granted: { type: Boolean, required: true },
    at: { type: Date, required: true, default: Date.now },
    source: { type: String, enum: ['counter', 'card', 'staff'], required: true },
    textVersion: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { _id: false }
)

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, required: true }, // minúsculas y sin acentos: para buscar
    phone: String, // normalizado: 549 + característica + número
    email: { type: String, lowercase: true, trim: true },
    cardCode: { type: String, required: true }, // el que lleva el QR
    branchId: String,
    stamps: { type: Number, default: 0, min: 0 }, // sellos hacia el próximo premio
    totalStamps: { type: Number, default: 0, min: 0 },
    rewardsAvailable: { type: Number, default: 0, min: 0 },
    rewardsRedeemed: { type: Number, default: 0, min: 0 },
    lastStampAt: Date,
    lastVisitAt: { type: Date, required: true, default: Date.now }, // último sello o canje
    marketingOptIn: { type: Boolean, default: false },
    consentLog: { type: [consentSchema], default: [] }
  },
  { timestamps: true, optimisticConcurrency: true }
)
customerSchema.index({ tenantId: 1, cardCode: 1 }, { unique: true })
customerSchema.index(
  { tenantId: 1, phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string' } } }
)
customerSchema.index(
  { tenantId: 1, email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
)
customerSchema.index({ tenantId: 1, lastVisitAt: 1 })

customerSchema.pre('validate', function () {
  if (this.name) this.nameKey = toNameKey(this.name)
})

export default mongoose.models.Customer || mongoose.model('Customer', customerSchema)
