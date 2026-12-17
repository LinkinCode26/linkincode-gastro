// Esquema Mongoose: Campaign. Mensaje + destinatarios elegidos al crearla (solo con consentimiento).
import mongoose from 'mongoose'

const recipientSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    sentAt: Date
  },
  { _id: false }
)

const campaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    channel: { type: String, enum: ['whatsapp', 'email'], required: true },
    audience: { type: String, enum: ['inactive', 'rewardPending', 'all'], required: true },
    message: { type: String, required: true, maxlength: 600 },
    recipients: { type: [recipientSchema], default: [] },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
)
campaignSchema.index({ tenantId: 1, createdAt: -1 })
campaignSchema.index({ tenantId: 1, 'recipients.customerId': 1 })

export default mongoose.models.Campaign || mongoose.model('Campaign', campaignSchema)