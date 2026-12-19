// CORS_ORIGIN: orígenes separados por coma. Admite un comodín por subdominio: https://*.linkincode.com.ar
// (el comodín vale por una sola etiqueta: no cubre "a.b.linkincode.com.ar"). Vacío = todos (solo desarrollo).
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** @returns {(origin: string) => boolean} */
export function originMatcher(raw = '') {
  const list = String(raw)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  if (!list.length) return () => true
  const exact = new Set(list.filter((o) => !o.includes('*')))
  const wild = list
    .filter((o) => o.includes('*'))
    .map((o) => new RegExp(`^${o.split('*').map(escapeRegex).join('[a-z0-9-]+')}$`))
  return (origin) => exact.has(origin) || wild.some((re) => re.test(origin))
}
