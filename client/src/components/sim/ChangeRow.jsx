import { Trash2 } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import { QUICK, fieldClass, clamp } from './shared.jsx'

export default function ChangeRow({ row, ingredients, canRemove, onChange, onRemove }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const ing = ingredients.find((i) => i._id === row.ingredientId)
  const pct = Number(row.percent)
  const valid = row.percent !== '' && Number.isFinite(pct)

  return (
    <div className="space-y-3 rounded-xl border border-border bg-slate-50 p-3">
      <div className="flex items-center gap-2">
        <select
          aria-label={t('margin.sim.ingredient')}
          className={`${fieldClass} min-w-0 flex-1`}
          value={row.ingredientId}
          onChange={(e) => onChange({ ingredientId: e.target.value })}
        >
          <option value="">{t('margin.sim.choose')}</option>
          {ingredients.map((i) => (
            <option key={i._id} value={i._id}>
              {i.name}
            </option>
          ))}
        </select>
        {canRemove && (
          <button
            type="button"
            className="icon-btn"
            onClick={onRemove}
            aria-label={t('margin.sim.remove')}
            title={t('margin.sim.remove')}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label={t('margin.sim.percent')}
          min={-50}
          max={100}
          step={1}
          className="min-w-0 flex-1 accent-brand"
          value={clamp(valid ? pct : 0, -50, 100)}
          onChange={(e) => onChange({ percent: e.target.value })}
        />
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <input
            aria-label={t('margin.sim.percent')}
            className={`${fieldClass} w-20 text-right`}
            type="number"
            step="0.1"
            min={-100}
            max={1000}
            value={row.percent}
            onChange={(e) => onChange({ percent: e.target.value })}
          />
          %
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={pct === q}
            onClick={() => onChange({ percent: String(q) })}
            className={`rounded-pill border px-2.5 py-1 text-xs font-medium ${
              pct === q
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-border bg-surface text-muted hover:text-ink'
            }`}
          >
            +{q} %
          </button>
        ))}
      </div>

      {ing?.unitCost > 0 && valid && (
        <p className="text-xs text-muted">
          {fill(t('margin.sim.costFrom'), {
            from: fmt.unitCost(ing.unitCost, ing.baseUnit),
            to: fmt.unitCost(ing.unitCost * (1 + pct / 100), ing.baseUnit)
          })}
        </p>
      )}
    </div>
  )
}
