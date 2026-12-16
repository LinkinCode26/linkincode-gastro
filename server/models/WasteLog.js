// Esquema Mongoose: WasteLog. Merma o desposte tipificado, valorizado al costo vigente al registrarlo.
import mongoose from 'mongoose'
import { makeAppendOnly } from '../core/immutable.js'
import { BASE_UNITS } from './Ingredient.js'

// 'desposte' = recortes: se valorizan pero no descuentan stock (ya están en el rendimiento).
export const TRIM_TYPE = 'desposte'
export const WASTE_TYPES = ['vencimiento', 'preparacion', 'rotura', 'consumo', TRIM_TYPE, 'otro']

const wasteLogSchema = new mongoose.Schema(
  {
    branchId: { type: String, required: true },
    shift: String,
    warehouse: String,
    date: { type: Date, required: true, default: Date.now },
    ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    baseUnit: { type: String, enum: BASE_UNITS, required: true },
    quantity: { type: Number, required: true, min: 0 }, // unidad base
    type: { type: String, enum: WASTE_TYPES, required: true },
    unitCost: { type: Number, required: true, min: 0 }, // costo vigente al registrar
    cost: { type: Number, required: true, min: 0 }, // quantity × unitCost
    note: String,
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
)
wasteLogSchema.index({ tenantId: 1, branchId: 1, date: -1 })
wasteLogSchema.index({ tenantId: 1, ingredientId: 1, date: -1 })
makeAppendOnly(wasteLogSchema)

export default mongoose.models.WasteLog || mongoose.model('WasteLog', wasteLogSchema)