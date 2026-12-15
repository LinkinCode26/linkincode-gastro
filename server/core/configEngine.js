// Valida, completa con defaults y cachea la config del tenant (ADR 0003).
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { tenantConfigSchema } from './configSchemas.js'
import Tenant from '../models/Tenant.js'

const TEMPLATES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../config/templates')
const CACHE_TTL_MS = 60_000
const cache = new Map() // tenantId -> { config, expires }

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Mezcla en profundidad: los objetos se combinan, los arrays y escalares se reemplazan. */
export function deepMerge(base, override) {
  if (!isPlainObject(base) || !isPlainObject(override)) return override ?? base
  const out = { ...base }
  for (const [k, v] of Object.entries(override)) {
    out[k] = k in base ? deepMerge(base[k], v) : v
  }
  return out
}

/** Valida y completa defaults. Lanza ZodError si la config es inválida. */
export const parseTenantConfig = (raw) => tenantConfigSchema.parse(raw)

export async function listTemplates() {
  return (await readdir(TEMPLATES_DIR))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
}

export async function loadTemplate(name) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Plantilla inválida: ${name}`)
  try {
    return JSON.parse(await readFile(path.join(TEMPLATES_DIR, `${name}.json`), 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error(
        `No existe la plantilla "${name}". Disponibles: ${(await listTemplates()).join(', ')}`,
        { cause: err }
      )
    }
    throw err
  }
}

/** Config final = base (plantilla o tenant clonado) + overrides, validada. */
export const buildTenantConfig = (base, overrides = {}) =>
  parseTenantConfig(deepMerge(base, overrides))

/** Config validada del tenant activo (con cache). Devuelve null si no existe o está inactivo. */
export async function getTenantConfig(tenantId) {
  const hit = cache.get(tenantId)
  if (hit && hit.expires > Date.now()) return hit.config
  const doc = await Tenant.findOne({ tenantId, active: true }).lean()
  if (!doc) {
    cache.delete(tenantId)
    return null
  }
  // Se vuelve a parsear: completa campos nuevos del esquema en configs ya guardadas.
  const config = parseTenantConfig(doc.config)
  cache.set(tenantId, { config, expires: Date.now() + CACHE_TTL_MS })
  return config
}

export const invalidateTenantConfig = (tenantId) =>
  tenantId ? cache.delete(tenantId) : cache.clear()
