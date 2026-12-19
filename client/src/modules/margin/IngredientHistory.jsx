// [GastroMargin] Historial de precios de cada insumo (inmutable: solo se agrega)
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import PriceHistoryChart from '../../components/PriceHistoryChart.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

export default function IngredientHistory() {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const [ingredients, setIngredients] = useState(null)
  const [id, setId] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

  useEffect(() => {
    let alive = true
    api
      .get('/catalog/ingredients', { params: { active: true, limit: 500 } })
      .then(({ data: d }) => {
        if (!alive) return
        setIngredients(d.items)
        setId(d.items[0]?._id ?? '')
      })
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!id) return
    let alive = true
    api
      .get(`/margin/ingredients/${id}/history`)
      .then(({ data: d }) => alive && setData(d))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [id])

  const current = data?.ingredient.id === id ? data : null
  const unit = current?.ingredient.baseUnit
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
    <div className="space-y-6">
      <PageHead title={t('margin.history.title')} />
      <SectionTabs moduleId="margin" />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <section className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-card">
        <p className="text-sm text-muted">{t('margin.history.intro')}</p>
        {ingredients?.length === 0 && <p className="text-sm text-muted">{t('margin.history.empty')}</p>}
        {ingredients?.length > 0 && (
          <select
            aria-label={t('margin.history.choose')}
            className={fieldClass}
            value={id}
            onChange={(e) => setId(e.target.value)}
          >
            {ingredients.map((i) => (
              <option key={i._id} value={i._id}>
                {i.name}
              </option>
            ))}
          </select>
        )}
        {id && !current && !error && <p className="text-sm text-muted">{t('app.loading')}</p>}
        {current && (
          <>
            <PriceHistoryChart
              points={current.points.map((p) => ({ at: p.at, value: p.unitCost }))}
              format={(v) => fmt.unitCost(v, unit)}
              locale={config.locale}
              emptyText={t('margin.detail.noHistory')}
            />
            <DataTable columns={columns} rows={[...current.points].reverse()} rowKey="at" />
          </>
        )}
      </section>
    </div>
  )
}