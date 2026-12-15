// Esquema Mongoose: Recipe. `quantity` es neta, en la unidad base del insumo.
import mongoose from 'mongoose'
import { toNameKey } from './Ingredient.js'

const itemSchema = new mongoose.Schema(
  {
    ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    quantity: { type: Number, required: true, min: 0 }
  },
  { _id: false }
)

const recipeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    externalCode: String, // código del plato en la caja, para cruzar con ventas
    category: String,
    salePrice: { type: Number, min: 0, default: 0 },
    items: { type: [itemSchema], default: [] },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
)
recipeSchema.index({ tenantId: 1, nameKey: 1 }, { unique: true })
recipeSchema.index({ tenantId: 1, externalCode: 1 })

recipeSchema.pre('validate', function () {
  if (this.name) this.nameKey = toNameKey(this.name)
})

export default mongoose.models.Recipe || mongoose.model('Recipe', recipeSchema)
