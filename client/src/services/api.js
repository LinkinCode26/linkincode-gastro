// Cliente Axios con interceptor JWT y aislamiento por tenant
import axios from 'axios'

// Tenant del despliegue: VITE_TENANT_SLUG (local) o el subdominio ({tenantId}.linkincode.com.ar).
function resolveTenantSlug() {
  const fromEnv = import.meta.env.VITE_TENANT_SLUG
  if (fromEnv) return fromEnv
  const parts = window.location.hostname.split('.')
  return parts.length >= 3 && parts[0] !== 'www' ? parts[0] : ''
}

export const tenantSlug = resolveTenantSlug()

const TOKEN_KEY = `gastro.token.${tenantSlug}`
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY)
}

export const UNAUTHORIZED_EVENT = 'gastro:unauthorized'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

api.interceptors.request.use((config) => {
  if (tenantSlug) config.headers['X-Tenant-Slug'] = tenantSlug
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Sesión vencida: se limpia y la app vuelve al login (en el login no hay token todavía).
    if (err.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    return Promise.reject(err)
  }
)

export const errorMessage = (err) =>
  err.response?.data?.message || 'No pudimos conectar con el servidor. Probá de nuevo.'

export default api
