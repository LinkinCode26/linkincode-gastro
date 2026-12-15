// Esquema Mongoose: Ingredient. Costos y cantidades siempre en unidad base (g, ml, u).
import mongoose from 'mongoose'

export const BASE_UNITS = ['g', 'ml', 'u']

const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true }, // minúsculas y sin acentos: evita duplicados
    baseUnit: { type: String, enum: BASE_UNITS, required: true },
    yield: { type: Number, min: 0.01, max: 1, default: 1 }, // rendimiento: neto / bruto
    unitCost: { type: Number, min: 0, default: 0 }, // por unidad base, sin IVA
    costUpdatedAt: Date,
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
)
ingredientSchema.index({ tenantId: 1, nameKey: 1 }, { unique: true })

export const toNameKey = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')

ingredientSchema.pre('validate', function () {
  if (this.name) this.nameKey = toNameKey(this.name)
})

export default mongoose.models.Ingredient || mongoose.model('Ingredient', ingredientSchema)
