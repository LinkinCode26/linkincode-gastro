// Config del tenant, módulos activos y rol
import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import api, { tenantSlug, tokenStore, UNAUTHORIZED_EVENT, errorMessage } from '../services/api.js'
import texts from '../texts/es-AR.js'

export const TenantConfigContext = createContext(null)

const lookup = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj)

// La marca solo cambia --color-brand y --color-brand-soft (los colores de estado no cambian).
function applyBrand(color) {
  if (!color) return
  const root = document.documentElement.style
  root.setProperty('--color-brand', color)
  root.setProperty('--color-brand-soft', `color-mix(in srgb, ${color} 10%, white)`)
}

const branchKey = `gastro.branch.${tenantSlug}`

export function TenantConfigProvider({ children }) {
  const [status, setStatus] = useState('loading') // loading | anon | ready | error
  const [error, setError] = useState(null)
  const [brand, setBrand] = useState(null) // público: marca y sucursales
  const [session, setSession] = useState(null) // { user, permissions, config }
  const [branchId, setBranchIdState] = useState(null)
  const [shift, setShift] = useState(null)

  const config = session?.config ?? null

  const pickBranch = useCallback((sess, preferred) => {
    const allowed = sess.user.branchIds.length
      ? sess.config.branches.filter((b) => sess.user.branchIds.includes(b.id))
      : sess.config.branches
    const wanted = [preferred, localStorage.getItem(branchKey)].find((id) =>
      allowed.some((b) => b.id === id)
    )
    const chosen = wanted ?? allowed[0]?.id ?? null
    setBranchIdState(chosen)
    setShift(allowed.find((b) => b.id === chosen)?.shifts[0] ?? null)
  }, [])

  const loadSession = useCallback(
    async (preferredBranch) => {
      const { data } = await api.get('/auth/me')
      applyBrand(data.config.branding.primaryColor)
      setSession(data)
      pickBranch(data, preferredBranch)
      setStatus('ready')
    },
    [pickBranch]
  )

  const boot = useCallback(async () => {
    setStatus('loading')
    setError(null)
    if (!tenantSlug) {
      setError('No se pudo identificar el comercio (falta el subdominio o VITE_TENANT_SLUG).')
      return setStatus('error')
    }
    try {
      const { data } = await api.get(`/public/tenant/${tenantSlug}`)
      setBrand(data)
      applyBrand(data.primaryColor)
      if (tokenStore.get()) await loadSession()
      else setStatus('anon')
    } catch (err) {
      if (err.response?.status === 401) return setStatus('anon')
      setError(err.response?.status === 404 ? 'Comercio no encontrado.' : errorMessage(err))
      setStatus('error')
    }
  }, [loadSession])

  useEffect(() => {
    boot()
  }, [boot])

  const logout = useCallback(() => {
    tokenStore.clear()
    setSession(null)
    setStatus('anon')
  }, [])

  /** Reemplaza la config en memoria después de guardar ajustes (sin recargar la sesión). */
  const updateConfig = useCallback(
    (next) => setSession((s) => (s ? { ...s, config: next } : s)),
    []
  )  

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout)
  }, [logout])

  /** credentials: { email, password } o { email, pin } */
  const login = useCallback(
    async (credentials, preferredBranch) => {
      const { data } = await api.post('/auth/login', credentials)
      tokenStore.set(data.token)
      await loadSession(preferredBranch)
    },
    [loadSession]
  )

  const setBranchId = useCallback(
    (id) => {
      setBranchIdState(id)
      localStorage.setItem(branchKey, id)
      setShift(config?.branches.find((b) => b.id === id)?.shifts[0] ?? null)
    },
    [config]
  )

  const value = useMemo(() => {
    const user = session?.user ?? null
    const branches = !config
      ? []
      : user.branchIds.length
        ? config.branches.filter((b) => user.branchIds.includes(b.id))
        : config.branches
    return {
      status,
      error,
      brand,
      config,
      user,
      permissions: session?.permissions ?? [],
      branches,
      branchId,
      setBranchId,
      shift,
      setShift,
      login,
      logout,
      updateConfig,
      reload: boot,
      // Texto para el comerciante: terminology del tenant por encima de es-AR.
      t: (key) => config?.terminology?.[key] ?? lookup(texts, key) ?? key
    }
  }, [status, error, brand, config, session, branchId, shift, setBranchId, login, logout, updateConfig, boot])

  return <TenantConfigContext.Provider value={value}>{children}</TenantConfigContext.Provider>
}
