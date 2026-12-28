// Gráfico del detalle: costo del plato o, si se eligió un insumo, su precio
import { useEffect, useState } from 'react'
import api from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import PriceHistoryChart from '../../components/PriceHistoryChart.jsx'

export default function DishHistoryPanel({ history, ingredientId, onBack }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!ingredientId) return
    let alive = true
    api
      .get(`/margin/ingredients/${ingredientId}/history`)
      .then(({ data: d }) => alive && setData(d))
      .catch(() => alive && setData(null))
    return () => {
      alive = false
    }
  }, [ingredientId])

  const ing = ingredientId && data?.ingredient.id === ingredientId ? data : null
  const points = ing
    ? ing.points.map((p) => ({ at: p.at, value: p.unitCost }))
    : history.map((p) => ({ at: p.at, value: p.cost }))
  const format = ing ? (v) => fmt.unitCost(v, ing.ingredient.baseUnit) : fmt.money

  return (
    <div className="min-w-0 space-y-2">
      <h3 className="text-sm font-medium text-muted">
        {ing
          ? fill(t('margin.detail.ingredientHistory'), { name: ing.ingredient.name })
          : t('margin.detail.costHistory')}
      </h3>
      <PriceHistoryChart
        points={points}
        format={format}
        locale={config.locale}
        emptyText={t('margin.detail.noHistory')}
        height={220}
      />
      {ing && (
        <button type="button" onClick={onBack} className="text-sm text-brand">
          {t('margin.detail.backToDish')}
        </button>
      )}
    </div>
  )
}