import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { useDebounced } from '../../../hooks/useDebounced.js'
import { fill } from '../../../hooks/useFormat.js'

export default function useCounter(onChanged) {
  const { t, branchId } = useTenantConfig()
  const canErase = usePermission('loyal:data')
  const [q, setQ] = useState('')
  const search = useDebounced(q.trim(), 300)
  const [results, setResults] = useState([])
  const [current, setCurrent] = useState(null) // { customer, kind, earnedReward, reactivated }
  const [scanning, setScanning] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [registering, setRegistering] = useState(false)  

  useEffect(() => {
    let alive = true
    api
      .get('/loyal/customers', { params: { q: search || undefined } })
      .then(({ data }) => alive && setResults(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [search, reloadKey])

  function changed() {
    setReloadKey((k) => k + 1)
    onChanged?.()
  }

  // kind: 'stamp' | 'redeem'; target: { code } o { customerId }
  async function act(kind, target) {
    setBusy(true)
    setError(null)
    setEditing(false)
    try {
      const { data } = await api.post(kind === 'stamp' ? '/loyal/stamps' : '/loyal/stamps/redeem', {
        ...target,
        branchId: branchId ?? undefined
      })
      setCurrent({ ...data, kind })
      changed()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function erase(customer) {
    if (!window.confirm(fill(t('loyal.counter.eraseConfirm'), { name: customer.name }))) return
    setBusy(true)
    setError(null)
    try {
      await api.delete(`/loyal/customers/${customer.id}`)
      setCurrent(null)
      changed()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return { t, canErase, q, setQ, results, current, setCurrent, scanning, setScanning, editing,
    setEditing, busy, error, setError, registering, setRegistering, changed, act, erase }
}
