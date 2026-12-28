// [GastroMargin] Historial de precios de cada insumo (inmutable: solo se agrega)
import { useEffect, useState } from 'react'
import api, { errorMessage } from '../../services/api.js'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { useFormat } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import Modal from '../../components/layout/Modal.jsx'
import PageHead from '../../components/layout/PageHead.jsx'
import SectionTabs from '../../components/layout/SectionTabs.jsx'
import IngredientDetail from './history/IngredientDetail.jsx'

const AR_TZ = 'America/Argentina/Buenos_Aires'
const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:outline-2 focus:outline-brand'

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
          <IngredientDetail
            key={selected._id}
            ingredient={selected}
            onSaved={(doc) => setIngredients((list) => list.map((i) => (i._id === doc._id ? doc : i)))}
          />
        </Modal>
      )}
    </div>
  )
}