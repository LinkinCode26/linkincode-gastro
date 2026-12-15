// Esquema Mongoose: User
import mongoose from 'mongoose'
import { ROLES } from '../core/permissions.js'

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ROLES, required: true },
    passwordHash: { type: String, select: false },
    pinHash: { type: String, select: false },
    branchIds: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    lastLoginAt: Date
  },
  { timestamps: true }
)
userSchema.index({ tenantId: 1, email: 1 }, { unique: true })

export default mongoose.models.User || mongoose.model('User', userSchema)
