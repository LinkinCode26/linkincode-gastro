// [GastroMargin] Simulador de impacto por suba de insumos
import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import ChangeRow from './sim/ChangeRow.jsx'
import SimResult from './sim/SimResult.jsx'
import { Step, card, newRow } from './sim/shared.jsx'

export default function MarginSimulator() {
  const { t } = useTenantConfig()
  const [ingredients, setIngredients] = useState([])
  const [rows, setRows] = useState([newRow()])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    api
      .get('/catalog/ingredients', { params: { active: true, limit: 500 } })
      .then(({ data }) => alive && setIngredients(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [])

  const update = (i, patch) =>
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const usable = rows.filter(
    (r) => r.ingredientId && r.percent !== '' && Number.isFinite(Number(r.percent))
  )

  async function run() {
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/margin/simulate', {
        changes: usable.map((r) => ({ ingredientId: r.ingredientId, percent: Number(r.percent) }))
      })
      setResult(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }


  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('margin.sim.intro')}</p>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <section className={`${card} space-y-4 lg:sticky lg:top-20`}>
          <Step n={1}>{t('margin.sim.stepChanges')}</Step>
          <div className="space-y-3">
            {rows.map((r, i) => (
              <ChangeRow
                key={i}
                row={r}
                ingredients={ingredients}
                canRemove={rows.length > 1}
                onChange={(patch) => update(i, patch)}
                onRemove={() => setRows((rs) => rs.filter((_, k) => k !== i))}
              />
            ))}
          </div>
          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border py-2 text-sm font-medium text-brand hover:bg-brand-soft"
            onClick={() => setRows((rs) => [...rs, newRow()])}
          >
            <Plus size={16} aria-hidden="true" />
            {t('margin.sim.add')}
          </button>
          <button
            type="button"
            disabled={busy || !usable.length}
            onClick={run}
            className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? t('margin.sim.running') : t('margin.sim.run')}
          </button>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </section>

        <SimResult result={result} busy={busy} />
      </div>
    </div>
  )
}
