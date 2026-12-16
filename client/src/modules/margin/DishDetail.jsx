// Detalle de un plato: desglose del costo por insumo e historial. Se monta con key={dishId}.
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill, useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import KpiCard from '../../components/layout/KpiCard.jsx'
import PriceHistoryChart from '../../components/PriceHistoryChart.jsx'
import StatusPill from '../../components/StatusPill.jsx'

const TONES = { healthy: 'ok', tight: 'warn', review: 'danger', critical: 'danger' }

export default function DishDetail({ dishId, onClose }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const [dish, setDish] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)
  const [ingredientId, setIngredientId] = useState(null)
  const [ingredientHistory, setIngredientHistory] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      api.get(`/margin/dishes/${dishId}`),
      api.get(`/margin/dishes/${dishId}/history`)
    ])
      .then(([d, h]) => {
        if (!alive) return
        setDish(d.data)
        setHistory(h.data.points)
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [dishId])

  useEffect(() => {
    if (!ingredientId) return
    let alive = true
    api
      .get(`/margin/ingredients/${ingredientId}/history`)
      .then(({ data }) => alive && setIngredientHistory(data))
      .catch(() => alive && setIngredientHistory(null))
    return () => {
      alive = false
    }
  }, [ingredientId])

  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    )
  }
  if (!dish) return <p className="text-muted">{t('app.loading')}</p>

  const ingHistory = ingredientHistory?.ingredient.id === ingredientId ? ingredientHistory : null
  const tone = TONES[dish.status] ?? 'neutral'
  const columns = [
    {
      key: 'name',
      header: t('margin.col.ingredient'),
      render: (l) => (
        <button
          type="button"
          onClick={() => setIngredientId(l.ingredientId)}
          className={`text-left hover:text-brand ${l.missingCost ? 'text-danger' : ''}`}
        >
          {l.name}
        </button>
      )
    },
    {
      key: 'quantity',
      header: t('margin.col.quantity'),
      align: 'right',
      render: (l) => fmt.qty(l.quantity, l.baseUnit)
    },
    {
      key: 'yield',
      header: t('margin.col.yield'),
      align: 'right',
      render: (l) => fmt.pct(l.yield * 100)
    },
    {
      key: 'unitCost',
      header: t('margin.col.unitCost'),
      align: 'right',
      render: (l) => (l.missingCost ? '—' : fmt.unitCost(l.unitCost, l.baseUnit))
    },
    {
      key: 'cost',
      header: t('margin.col.cost'),
      align: 'right',
      render: (l) => fmt.moneyFine(l.cost)
    },
    {
      key: 'share',
      header: t('margin.col.share'),
      align: 'right',
      render: (l) => fmt.pct(l.share)
    }
  ]

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">{dish.name}</h2>
        <StatusPill status={dish.status} issue={dish.issue} />
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-sm text-muted hover:text-ink"
        >
          {t('margin.detail.close')}
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t('margin.col.price')} value={fmt.money(dish.salePrice)} />
        <KpiCard label={t('margin.col.cost')} value={fmt.money(dish.cost)} />
        <KpiCard label={t('foodCost')} value={fmt.pct(dish.foodCost)} />
        <KpiCard label={t('margin.col.margin')} value={fmt.pct(dish.margin)} tone={tone} />
      </div>

      <DataTable columns={columns} rows={dish.lines} rowKey="ingredientId" />
      {dish.issue === 'missingCost' && (
        <p className="text-sm text-danger">{t('margin.detail.missingCostHint')}</p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium text-muted">{t('margin.detail.costHistory')}</h3>
        <PriceHistoryChart
          points={history.map((p) => ({ at: p.at, value: p.cost }))}
          format={fmt.money}
          locale={config.locale}
          emptyText={t('margin.detail.noHistory')}
        />
      </div>

      {ingHistory && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-muted">
            {fill(t('margin.detail.ingredientHistory'), { name: ingHistory.ingredient.name })}
          </h3>
          <PriceHistoryChart
            points={ingHistory.points.map((p) => ({ at: p.at, value: p.unitCost }))}
            format={(v) => fmt.unitCost(v, ingHistory.ingredient.baseUnit)}
            locale={config.locale}
            emptyText={t('margin.detail.noHistory')}
          />
        </div>
      )}
    </section>
  )
}