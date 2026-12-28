import { useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { MAX_BYTES, needsBranch, readText } from './helpers.js'

export default function usePlanilla(onImported) {
  const { t, config, branches, branchId } = useTenantConfig()
  const { encoding } = config.pos.localeFormat
  const [type, setType] = useState('purchases')
  const [branch, setBranch] = useState(branchId ?? branches[0]?.id ?? '')
  const [file, setFile] = useState(null) // { name, content }
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(null) // 'preview' | 'confirm' | null
  const [error, setError] = useState(null)

  const body = (f, tp, br) => ({
    fileName: f.name,
    content: f.content,
    ...(needsBranch(tp) && br ? { branchId: br } : {})
  })

  async function runPreview(f, tp, br) {
    setBusy('preview')
    setError(null)
    setPreview(null)
    try {
      const { data } = await api.post(`/import/${tp}/preview`, body(f, tp, br))
      setPreview(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function onPick(e) {
    const picked = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir el mismo archivo después de corregirlo
    if (!picked) return
    setResult(null)
    if (picked.size > MAX_BYTES) {
      setFile(null)
      setPreview(null)
      return setError(t('planilla.tooBig'))
    }
    const f = { name: picked.name, content: await readText(picked, encoding) }
    setFile(f)
    runPreview(f, type, branch)
  }

  function changeType(next) {
    setType(next)
    setResult(null)
    if (file) runPreview(file, next, branch)
  }

  function changeBranch(next) {
    setBranch(next)
    if (file) runPreview(file, type, next)
  }

  async function confirm() {
    setBusy('confirm')
    setError(null)
    try {
      const { data } = await api.post(`/import/${type}/confirm`, {
        ...body(file, type, branch),
        skipInvalid: preview.errorCount > 0
      })
      setResult(data)
      setPreview(null)
      setFile(null)
      onImported?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }
  return { type, branch, file, preview, result, setResult, busy, error, onPick, changeType, changeBranch, confirm }
}
