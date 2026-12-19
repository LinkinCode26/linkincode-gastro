// Plugin de Mongoose fail-closed que inyecta tenantId (ADR 0001).
// Se registra de forma global en registerPlugins.js; Tenant y JobLock quedan fuera
// con markTenantExempt(schema).
import { isBypassed, requireTenantId, TenantContextError } from './tenantContext.js'

const exemptSchemas = new WeakSet()

/** Excluye un schema del aislamiento (solo Tenant y JobLock). Llamar antes de mongoose.model(). */
export function markTenantExempt(schema) {
  exemptSchemas.add(schema)
  return schema
}

/** ¿Este schema está fuera del aislamiento por tenant? (Tenant y JobLock) */
export function isTenantExempt(schema) {
  return exemptSchemas.has(schema)
}

const FILTER_OPS = [
  'find',
  'findOne',
  'findOneAndUpdate',
  'findOneAndDelete',
  'findOneAndReplace',
  'countDocuments',
  'distinct',
  'updateOne',
  'updateMany',
  'replaceOne',
  'deleteOne',
  'deleteMany'
]
const REPLACE_OPS = ['replaceOne', 'findOneAndReplace']
const BLOCKED_STAGES = ['$lookup', '$graphLookup', '$unionWith', '$merge', '$out']
const FIRST_ONLY_STAGES = ['$search', '$searchMeta', '$vectorSearch', '$documents']

// ── Helpers puros (testeables sin base de datos) ────────────────────────────

export function scopeFilter(filter, tenantId) {
  const current = filter?.tenantId
  if (current !== undefined && current !== tenantId) {
    throw new TenantContextError('El filtro apunta a otro tenant')
  }
  return { ...filter, tenantId }
}

export function scopeDocument(doc, tenantId) {
  const current = doc?.tenantId
  if (current !== undefined && current !== null && current !== tenantId) {
    throw new TenantContextError('El documento pertenece a otro tenant')
  }
  if (typeof doc?.$isMongooseDocumentPrototype === 'boolean' || typeof doc?.set === 'function') {
    doc.tenantId = tenantId
    return doc
  }
  return { ...doc, tenantId }
}

/** Un update no puede reasignar el documento a otro tenant. */
export function assertUpdateKeepsTenant(update, tenantId) {
  if (!update || Array.isArray(update)) return
  const bad = (v) => v !== undefined && v !== tenantId
  if (bad(update.tenantId)) throw new TenantContextError('No se puede cambiar el tenant')
  for (const op of ['$set', '$setOnInsert']) {
    if (bad(update[op]?.tenantId)) throw new TenantContextError('No se puede cambiar el tenant')
  }
  if (update.$unset && 'tenantId' in update.$unset) {
    throw new TenantContextError('No se puede quitar el tenant')
  }
}

export function scopePipeline(pipeline, tenantId) {
  for (const stage of pipeline) {
    const key = Object.keys(stage)[0]
    if (BLOCKED_STAGES.includes(key)) {
      throw new TenantContextError(`${key} no está permitido en consultas con aislamiento`)
    }
  }
  const first = pipeline[0] ? Object.keys(pipeline[0])[0] : null
  if (FIRST_ONLY_STAGES.includes(first)) {
    throw new TenantContextError(`${first} no está soportado con aislamiento por tenant`)
  }
  if (first === '$geoNear') {
    const geo = pipeline[0].$geoNear
    return [
      { $geoNear: { ...geo, query: scopeFilter(geo.query ?? {}, tenantId) } },
      ...pipeline.slice(1)
    ]
  }
  return [{ $match: { tenantId } }, ...pipeline]
}

export function scopeBulkOps(ops, tenantId) {
  return ops.map((op) => {
    const kind = Object.keys(op)[0]
    const body = op[kind]
    switch (kind) {
      case 'insertOne':
        return { insertOne: { ...body, document: scopeDocument(body.document, tenantId) } }
      case 'updateOne':
      case 'updateMany':
        assertUpdateKeepsTenant(body.update, tenantId)
        return { [kind]: { ...body, filter: scopeFilter(body.filter, tenantId) } }
      case 'replaceOne':
        return {
          replaceOne: {
            ...body,
            filter: scopeFilter(body.filter, tenantId),
            replacement: scopeDocument(body.replacement, tenantId)
          }
        }
      case 'deleteOne':
      case 'deleteMany':
        return { [kind]: { ...body, filter: scopeFilter(body.filter, tenantId) } }
      default:
        throw new TenantContextError(`bulkWrite: operación no soportada (${kind})`)
    }
  })
}

// ── Plugin ──────────────────────────────────────────────────────────────────

export function tenantPlugin(schema) {
  if (exemptSchemas.has(schema)) return

  schema.add({ tenantId: { type: String, required: true, immutable: true } })

  // Consultas con filtro: find*, count, distinct, update*, delete*, replace*
  schema.pre(FILTER_OPS, function () {
    if (isBypassed()) return
    const tenantId = requireTenantId(`${this.model.modelName}.${this.op}`)
    this.setQuery(scopeFilter(this.getFilter(), tenantId))
    const update = this.getUpdate()
    if (REPLACE_OPS.includes(this.op)) {
      this.setUpdate(scopeDocument(update, tenantId))
    } else {
      assertUpdateKeepsTenant(update, tenantId)
    }
  })

  // No se puede acotar por tenant: se rechaza (usar countDocuments).
  schema.pre('estimatedDocumentCount', function () {
    if (isBypassed()) return
    throw new TenantContextError('estimatedDocumentCount no respeta el tenant: usar countDocuments')
  })

  // Documentos: se asigna el tenant antes de validar (el `required` corre en validate).
  function stampDocument() {
    if (isBypassed()) return
    const tenantId = requireTenantId(`${this.constructor.modelName}.save`)
    if (this.tenantId && this.tenantId !== tenantId) {
      throw new TenantContextError('El documento pertenece a otro tenant')
    }
    this.tenantId = tenantId
  }
  schema.pre('validate', stampDocument)
  schema.pre('save', stampDocument)

  for (const op of ['deleteOne', 'updateOne']) {
    schema.pre(op, { document: true, query: false }, function () {
      if (isBypassed()) return
      const tenantId = requireTenantId(`${this.constructor.modelName}.${op}`)
      if (this.tenantId !== tenantId) throw new TenantContextError('El documento es de otro tenant')
    })
  }

  schema.pre('insertMany', async function (docs) {
    if (isBypassed()) return
    const tenantId = requireTenantId(`${this.modelName}.insertMany`)
    docs.forEach((d, i) => {
      docs[i] = scopeDocument(d, tenantId)
    })
  })

  schema.pre('bulkWrite', async function (ops) {
    if (isBypassed()) return
    const tenantId = requireTenantId(`${this.modelName}.bulkWrite`)
    ops.splice(0, ops.length, ...scopeBulkOps(ops, tenantId))
  })

  schema.pre('aggregate', function () {
    if (isBypassed()) return
    const tenantId = requireTenantId('aggregate')
    const pipeline = this.pipeline()
    pipeline.splice(0, pipeline.length, ...scopePipeline(pipeline, tenantId))
  })
}
