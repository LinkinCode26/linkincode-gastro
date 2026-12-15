// AsyncLocalStorage: contexto de tenant para HTTP, cron y eventos.
import { AsyncLocalStorage } from 'node:async_hooks'

/** @type {AsyncLocalStorage<{ tenantId?: string, bypass: boolean }>} */
const storage = new AsyncLocalStorage()

export class TenantContextError extends Error {
  constructor(message) {
    super(message)
    this.name = 'TenantContextError'
    this.code = 'TENANT_CONTEXT'
  }
}

/**
 * Ejecuta `fn` (y todo lo asíncrono que nazca de ella) dentro del tenant indicado.
 * Siempre devuelve una Promesa: el resultado se espera DENTRO del contexto, porque un
 * Query de Mongoose se ejecuta recién al hacer await (si no, correría sin tenant).
 */
export function runWithTenant(tenantId, fn) {
  if (typeof tenantId !== 'string' || !tenantId) {
    throw new TenantContextError('runWithTenant requiere un tenantId')
  }
  return storage.run({ tenantId, bypass: false }, async () => await fn())
}

/**
 * Desactiva el aislamiento por tenant dentro de `fn`.
 * Solo para SuperAdmin y scripts; siempre se declara de forma explícita.
 */
export function bypassTenantScope(fn) {
  return storage.run({ tenantId: getTenantId(), bypass: true }, async () => await fn())
}

export const getTenantId = () => storage.getStore()?.tenantId
export const isBypassed = () => storage.getStore()?.bypass === true

/** Devuelve el tenant actual o lanza error (fail-closed). */
export function requireTenantId(what = 'la operación') {
  const tenantId = getTenantId()
  if (!tenantId) {
    throw new TenantContextError(`No hay tenant en el contexto para ${what}`)
  }
  return tenantId
}
