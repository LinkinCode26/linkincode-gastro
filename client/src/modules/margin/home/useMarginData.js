import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../../services/api.js'
import { useDebounced } from '../../../hooks/useDebounced.js'

export default function useMarginData() {
  const [filters, setFilters] = useState({ q: '', status: '', below: false })
  const q = useDebounced(filters.q, 300)
  const [list, setList] = useState({ items: [], total: 0 })
  const [summary, setSummary] = useState(null)
  const [alerts, setAlerts] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showImport, setShowImport] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)  
  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }))

  // El botón "Cargar planilla" de la barra superior llega acá con ?cargar=1
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (!params.has('cargar')) return
    setShowImport(true)
    setParams({}, { replace: true })
  }, [params, setParams])

  useEffect(() => {
    let alive = true
    Promise.all([api.get('/margin/summary'), api.get('/margin/alerts')])
      .then(([s, a]) => {
        if (!alive) return
        setSummary(s.data)
        setAlerts(a.data)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [reloadKey])

  useEffect(() => {
    let alive = true
    api
      .get('/margin/dishes', {
        params: {
          q: q || undefined,
          status: filters.status || undefined,
          belowTarget: filters.below ? 'true' : undefined,
          limit: 200
        }
      })
      .then(({ data }) => {
        if (!alive) return
        setList(data)
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(errorMessage(err))
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [q, filters.status, filters.below, reloadKey])
  return { filters, setFilter, list, summary, alerts, selectedId, setSelectedId, loading, error, showImport, setShowImport, setReloadKey }
}
