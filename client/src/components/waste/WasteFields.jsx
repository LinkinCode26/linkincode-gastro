import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill } from '../../hooks/useFormat.js'

const TYPES = ['vencimiento', 'preparacion', 'rotura', 'consumo', 'desposte', 'otro']
const fieldClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-brand'


export default function WasteFields({ unitLabel, quantity, setQuantity, type, setType, shifts, shift, setShift, warehouses, warehouse, setWarehouse }) {
  const { t } = useTenantConfig()
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            {fill(t('flow.waste.quantity'), { unit: unitLabel || '—' })}
            <input
              className={`${fieldClass} mt-1 text-right`}
              type="number"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            {t('flow.waste.type')}
            <select
              className={`${fieldClass} mt-1`}
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              {TYPES.map((tp) => (
                <option key={tp} value={tp}>
                  {t(`flow.waste.types.${tp}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {type === 'desposte' && (
          <p className="text-xs text-muted">{t('flow.waste.desposteNote')}</p>
        )}

        <div className="grid grid-cols-2 gap-3">
          {shifts.length > 0 && (
            <label className="block text-sm">
              {t('flow.waste.shift')}
              <select
                className={`${fieldClass} mt-1`}
                value={shift}
                onChange={(e) => setShift(e.target.value)}
              >
                {shifts.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}
          {warehouses.length > 1 && (
            <label className="block text-sm">
              {t('flow.waste.warehouse')}
              <select
                className={`${fieldClass} mt-1`}
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
              >
                {warehouses.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
    </>
  )
}
