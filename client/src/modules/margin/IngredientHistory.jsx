// [GastroMargin] Historial de precios de cada insumo (inmutable: solo se agrega)
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import KpiCard from '../../components/layout/KpiCard.jsx'
import Modal from '../../components/layout/Modal.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import PriceHistoryChart from '../../components/PriceHistoryChart.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

// Se monta con key={ingredient._id} dentro del modal: cada apertura carga de cero.
function IngredientDetail({ ingredient }) {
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

export default function IngredientHistory() {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const [ingredients, setIngredients] = useState(null)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState(null)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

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

  const key = q.trim().toLowerCase()
  const rows = (ingredients ?? []).filter((i) => !key || i.name.toLowerCase().includes(key))

  const columns = [
    {
      key: 'name',
      header: t('margin.history.col.name'),
      render: (i) => (
        <button type="button" className="text-left font-medium hover:text-brand" onClick={() => setSelected(i)}>
          {i.name}
        </button>
      )
    },
    {
      key: 'unitCost',
      header: t('margin.history.col.cost'),
      align: 'right',
      render: (i) => (i.unitCost > 0 ? fmt.unitCost(i.unitCost, i.baseUnit) : '—')
    },
    {
      key: 'costUpdatedAt',
      header: t('margin.history.col.updated'),
      render: (i) => (i.costUpdatedAt ? date.format(new Date(i.costUpdatedAt)) : '—')
    },
    {
      key: 'view',
      header: '',
      render: (i) => (
        <button type="button" className="text-brand" onClick={() => setSelected(i)}>
          {t('margin.history.view')}
        </button>
      )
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

      <p className="text-sm text-muted">{t('margin.history.intro')}</p>
      {!ingredients && !error && <p className="text-muted">{t('app.loading')}</p>}
      {ingredients && (
        <div className="space-y-3">
          <input
            type="search"
            aria-label={t('margin.history.search')}
            placeholder={t('margin.history.search')}
            className={`${fieldClass} w-56`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <DataTable
            columns={columns}
            rows={rows}
            rowKey="_id"
            empty={ingredients.length ? t('margin.history.noMatch') : t('margin.history.empty')}
          />
        </div>
      )}

      {selected && (
        <Modal label={selected.name} onClose={() => setSelected(null)}>
          <IngredientDetail key={selected._id} ingredient={selected} />
        </Modal>
      )}
    </div>
  )
}