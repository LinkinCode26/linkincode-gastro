// Eventos internos entre módulos (ADR 0002). Preserva tenantContext y aísla fallos.
import { getTenantId, isBypassed, requireTenantId, runWithTenant } from './tenantContext.js'

export const EVENTS = {
  PURCHASES_IMPORTED: 'purchases.imported',
  SALES_IMPORTED: 'sales.imported',
  RECIPES_IMPORTED: 'recipes.imported',
  PRICE_CHANGED: 'price.changed'
}

const listeners = new Map() // evento -> Set<handler>

export function on(event, handler) {
  if (!listeners.has(event)) listeners.set(event, new Set())
  listeners.get(event).add(handler)
  return () => listeners.get(event)?.delete(handler)
}

export function clearListeners() {
  listeners.clear()
}

/**
 * Emite un evento dentro del tenant actual. Cada listener corre en el contexto de ese tenant
 * y un error en uno no afecta al emisor ni a los demás.
 * @returns {Promise<void>}
 */
export async function emit(event, payload = {}) {
  const tenantId = isBypassed() ? getTenantId() : requireTenantId(`emitir "${event}"`)
  if (!tenantId) throw new Error(`El evento "${event}" requiere un tenant`)
  const handlers = [...(listeners.get(event) ?? [])]
  const results = await Promise.allSettled(
    handlers.map((h) => runWithTenant(tenantId, () => h({ tenantId, ...payload })))
  )
  for (const r of results) {
    if (r.status === 'rejected') console.error(`[eventBus] listener de "${event}" falló:`, r.reason)
  }
}
