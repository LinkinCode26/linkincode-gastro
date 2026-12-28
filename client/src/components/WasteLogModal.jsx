// [GastroFlow] Registro tipificado de mermas y despostes
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../services/api.js'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { INPUT_UNITS, toBaseQuantity } from '../hooks/useFormat.js'
import Modal from './layout/Modal.jsx'
import WasteFields from './waste/WasteFields.jsx'

const fieldClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function WasteLogModal({ onSaved, onClose }) {
  const { t, config, branches, branchId, shift: currentShift } = useTenantConfig()
  const warehouses = config.rules.flow.warehouses
  const shifts = branches.find((b) => b.id === branchId)?.shifts ?? []

  const [ingredients, setIngredients] = useState([])
  const [ingredientId, setIngredientId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [type, setType] = useState('vencimiento')
  const [shift, setShift] = useState(currentShift ?? '')
  const [warehouse, setWarehouse] = useState(warehouses[0] ?? '')
  const [note, setNote] = useState('')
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

  const ingredient = ingredients.find((i) => i._id === ingredientId)
  const unitLabel = INPUT_UNITS[ingredient?.baseUnit]?.label ?? ''
  const amount = Number(quantity)
  const canSave = ingredient && Number.isFinite(amount) && amount > 0 && !busy

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/flow/waste', {
        branchId,
        shift: shift || undefined,
        warehouse: warehouse || undefined,
        ingredientId,
        quantity: toBaseQuantity(amount, ingredient.baseUnit),
        type,
        note: note.trim() || undefined
      })
      onSaved?.(data)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal label={t('flow.waste.title')} size="max-w-md" onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-3">
        <h2 className="pr-10 text-lg font-semibold">{t('flow.waste.title')}</h2>

        <label className="block text-sm">
          {t('flow.waste.ingredient')}
          <select
            className={`${fieldClass} mt-1`}
            value={ingredientId}
            onChange={(e) => setIngredientId(e.target.value)}
          >
            <option value="">{t('flow.waste.choose')}</option>
            {ingredients.map((i) => (
              <option key={i._id} value={i._id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>

        <WasteFields
          {...{ unitLabel, quantity, setQuantity, type, setType, shifts, shift, setShift, warehouses, warehouse, setWarehouse }}
        />

        <label className="block text-sm">
          {t('flow.waste.note')}
          <input
            className={`${fieldClass} mt-1`}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="text-sm text-muted hover:text-ink">
            {t('flow.waste.cancel')}
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy ? t('flow.waste.saving') : t('flow.waste.save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}