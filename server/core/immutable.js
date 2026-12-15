// Colecciones de solo-agregado (PriceSnapshot, AuditLog): se bloquean updates y deletes.
import { isBypassed } from './tenantContext.js'

const BLOCKED_OPS = [
  'updateOne',
  'updateMany',
  'replaceOne',
  'findOneAndUpdate',
  'findOneAndReplace',
  'findOneAndDelete',
  'deleteOne',
  'deleteMany'
]

export function makeAppendOnly(schema) {
  schema.pre(BLOCKED_OPS, function () {
    if (isBypassed()) return
    throw new Error(`${this.model.modelName} es de solo lectura/agregado (${this.op})`)
  })
  schema.pre('save', function () {
    if (!this.isNew && !isBypassed()) {
      throw new Error(`${this.constructor.modelName} no se puede modificar`)
    }
  })
  return schema
}
