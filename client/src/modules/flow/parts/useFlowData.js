import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../../services/api.js'

export const WASTE_DAYS = 30

export default function useFlowData(branchId) {
  const [pick, setPick] = useState({ branchId: null, id: null }) // conteo elegido para comparar
  const countId = pick.branchId === branchId ? pick.id : undefined
  const [variance, setVariance] = useState(null)
  const [counts, setCounts] = useState([])
  const [waste, setWaste] = useState(null)
  const [stock, setStock] = useState(null)
  const [panel, setPanel] = useState(null) // 'count' | 'waste' | null
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Desvío del conteo elegido (por defecto, el último)
  useEffect(() => {
    if (!branchId) return
    let alive = true
    api
      .get('/flow/variance', { params: { branchId, countId } })
      .then(({ data }) => {
        if (!alive) return
        setVariance(data)
        setError(null)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [branchId, countId, reloadKey])

  useEffect(() => {
    if (!branchId) return
    let alive = true
    Promise.all([
      api.get('/flow/counts', { params: { branchId, limit: 20 } }),
      api.get('/flow/waste', { params: { branchId, days: WASTE_DAYS, limit: 20 } }),
      api.get('/flow/stock', { params: { branchId } })
    ])
      .then(([c, w, s]) => {
        if (!alive) return
        setCounts(c.data.items)
        setWaste(w.data)
        setStock(s.data)
        setError(null)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [branchId, reloadKey])

  function saved() {
    setPanel(null)
    setPick({ branchId, id: null })
    setReloadKey((k) => k + 1)
  }
  return { countId, variance, counts, waste, stock, panel, setPanel, error, setPick, saved }
}
