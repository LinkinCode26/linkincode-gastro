// Esquema Mongoose: JobLock (fuera del aislamiento). Evita que un cron corra dos veces.
import mongoose from 'mongoose'
import { markTenantExempt } from '../core/tenantPlugin.js'

const jobLockSchema = markTenantExempt(
  new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true }
  })
)
jobLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

/** Toma el lock `name` por `ttlMs`. Devuelve false si otra instancia ya lo tomó. */
jobLockSchema.statics.acquire = async function (name, ttlMs) {
  try {
    await this.create({ name, expiresAt: new Date(Date.now() + ttlMs) })
    return true
  } catch (err) {
    if (err?.code === 11000) return false
    throw err
  }
}

export default mongoose.models.JobLock || mongoose.model('JobLock', jobLockSchema)
