import { useState, useEffect } from 'react'
import api, { errorMessage } from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { useFormat } from '../../../hooks/useFormat.js'
import DataTable from '../../../components/layout/DataTable.jsx'
import KpiCard from '../../../components/layout/KpiCard.jsx'
import PriceHistoryChart from '../../../components/PriceHistoryChart.jsx'
import YieldForm from './YieldForm.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'

// Se monta con key={ingredient._id} dentro del modal: cada apertura carga de cero.
export default function IngredientDetail({ ingredient, onSaved }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })
  const unit = ingredient.baseUnit

  useEffect(() => {
    let alive = true
    api
      .get(`/margin/ingredients/${ingredient._id}/history`)
      .then(({ data: d }) => alive && setData(d))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [ingredient._id])

  const points = data?.points ?? []
  const first = points[0]
  const last = points.at(-1)
  const total =
    points.length > 1 && first.unitCost > 0
      ? ((last.unitCost - first.unitCost) / first.unitCost) * 100
      : null

  const columns = [
    { key: 'at', header: t('margin.history.col.date'), render: (p) => date.format(new Date(p.at)) },
    {
      key: 'unitCost',
      header: t('margin.history.col.cost'),
      align: 'right',
      render: (p) => fmt.unitCost(p.unitCost, unit)
    },
    {
      key: 'variation',
      header: t('margin.history.col.change'),
      align: 'right',
      render: (p) => (
        <span className={p.variation > 0 ? 'text-danger' : p.variation < 0 ? 'text-ok' : ''}>
          {fmt.signedPct(p.variation)}
        </span>
      )
    },
    {
      key: 'source',
      header: t('margin.history.col.source'),
      render: (p) => t(`margin.history.source.${p.source}`)
    }
  ]

  return (
    <div className="space-y-4">
      <header className="pr-10">
        <h2 className="text-lg font-semibold">{ingredient.name}</h2>
        <p className="text-sm text-muted">{t('margin.history.intro')}</p>
      </header>
      <YieldForm ingredient={ingredient} onSaved={onSaved} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-sm text-muted">{t('app.loading')}</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard
              label={t('margin.history.current')}
              value={fmt.unitCost(last?.unitCost ?? ingredient.unitCost, unit)}
            />
            <KpiCard
              label={t('margin.history.first')}
              value={first ? fmt.unitCost(first.unitCost, unit) : '—'}
              hint={first ? date.format(new Date(first.at)) : undefined}
            />
            <KpiCard
              label={t('margin.history.total')}
              value={fmt.signedPct(total)}
              tone={total == null ? 'neutral' : total > 0 ? 'danger' : 'ok'}
            />
          </div>
          <PriceHistoryChart
            points={points.map((p) => ({ at: p.at, value: p.unitCost }))}
            format={(v) => fmt.unitCost(v, unit)}
            locale={config.locale}
            emptyText={t('margin.detail.noHistory')}
          />
          <DataTable columns={columns} rows={[...points].reverse()} rowKey="at" />
        </>
      )}
    </div>
  )
}
