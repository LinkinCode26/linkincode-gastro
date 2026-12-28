import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import KpiCard from '../../components/layout/KpiCard.jsx'
import StatusPill from '../../components/StatusPill.jsx'
import DishHistoryPanel from './DishHistoryPanel.jsx'

const TONES = { healthy: 'ok', tight: 'warn', review: 'danger', critical: 'danger' }

export default function DishDetail({ dishId }) {
  const { t } = useTenantConfig()
  const fmt = useFormat()
  const [dish, setDish] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)
  const [ingredientId, setIngredientId] = useState(null)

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


  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    )
  }
  if (!dish) return <p className="text-muted">{t('app.loading')}</p>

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
    <div className="space-y-3">
      <header className="flex flex-wrap items-center gap-3 pr-10">
        <h2 className="text-lg font-semibold">{dish.name}</h2>
        <StatusPill status={dish.status} issue={dish.issue} />
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 [&_.kpi-card]:gap-1.5 [&_.kpi-card]:px-4 [&_.kpi-card]:py-3">
        <KpiCard label={t('margin.col.price')} value={fmt.money(dish.salePrice)} />
        <KpiCard label={t('margin.col.cost')} value={fmt.money(dish.cost)} />
        <KpiCard label={t('foodCost')} value={fmt.pct(dish.foodCost)} />
        <KpiCard label={t('margin.col.margin')} value={fmt.pct(dish.margin)} tone={tone} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-2">
          <DataTable columns={columns} rows={dish.lines} rowKey="ingredientId" />
          {dish.issue === 'missingCost' && (
            <p className="text-sm text-danger">{t('margin.detail.missingCostHint')}</p>
          )}
        </div>
        <DishHistoryPanel
          history={history}
          ingredientId={ingredientId}
          onBack={() => setIngredientId(null)}
        />
      </div>
    </div>
  )
}