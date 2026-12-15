// Esquema Mongoose: Tenant (fuera del aislamiento: es el que define a los tenants)
import mongoose from 'mongoose'
import { markTenantExempt } from '../core/tenantPlugin.js'

const tenantSchema = markTenantExempt(
  new mongoose.Schema(
    {
      tenantId: { type: String, required: true, unique: true, immutable: true },
      active: { type: Boolean, default: true },
      config: { type: mongoose.Schema.Types.Mixed, required: true }
    },
    { timestamps: true }
  )
)

export default mongoose.models.Tenant || mongoose.model('Tenant', tenantSchema)
