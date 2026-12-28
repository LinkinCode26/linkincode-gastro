import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { useFormat, fill } from '../../hooks/useFormat.js'
import DataTable from '../layout/DataTable.jsx'
import { AR_TZ, sampleColumns } from './helpers.js'

export default function Preview({ preview, type, busy, confirm }) {
  const { t, config } = useTenantConfig()
  const fmt = useFormat()
  const date = new Intl.DateTimeFormat(config.locale, { timeZone: AR_TZ })
  const blocked =
    !preview ||
    preview.alreadyImported ||
    preview.missingColumns.length > 0 ||
    preview.validRows === 0
  const errorRows = (preview?.errors ?? []).map((e, i) => ({ ...e, id: i }))
  return (
    <>
      {preview && (
        <div className="space-y-4">
          <p className="text-sm font-medium">
            {fill(t('planilla.summary'), { valid: preview.validRows, total: preview.totalRows })}
          </p>

          {preview.alreadyImported && (
            <p role="alert" className="text-sm text-danger">
              {t('planilla.already')}
            </p>
          )}
          {preview.missingColumns.length > 0 && (
            <div role="alert" className="text-sm text-danger">
              <p>
                {fill(t('planilla.missingColumns'), {
                  cols: preview.missingColumns.map((f) => t(`planilla.fields.${f}`)).join(', ')
                })}
              </p>
              <p className="mt-1 text-muted">
                {t('planilla.foundColumns')} {preview.headers.join(' · ')}
              </p>
            </div>
          )}
          {preview.stats.newIngredients > 0 && (
            <p className="text-sm text-muted">
              {fill(t('planilla.newIngredients'), { n: preview.stats.newIngredients })}
            </p>
          )}
          {preview.stats.unmatchedSales > 0 && (
            <p className="text-sm text-warn">
              {fill(t('planilla.unmatchedSales'), { n: preview.stats.unmatchedSales })}
            </p>
          )}

          {preview.errorCount > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-danger">
                {t('planilla.errorsTitle')} ({preview.errorCount})
              </h3>
              <DataTable
                columns={[
                  { key: 'row', header: t('planilla.col.row') },
                  {
                    key: 'field',
                    header: t('planilla.col.field'),
                    render: (e) => t(`planilla.fields.${e.field}`)
                  },
                  { key: 'message', header: t('planilla.col.message') }
                ]}
                rows={errorRows}
              />
              {preview.errorCount > errorRows.length && (
                <p className="mt-1 text-xs text-muted">
                  {fill(t('planilla.errorsMore'), { n: errorRows.length })}
                </p>
              )}
            </div>
          )}

          {preview.validRows > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-muted">{t('planilla.sampleTitle')}</h3>
              <DataTable
                columns={sampleColumns(type, t, fmt, date)}
                rows={preview.sample.slice(0, 5)}
                rowKey="row"
              />
            </div>
          )}

          <button
            type="button"
            disabled={blocked || busy !== null}
            onClick={confirm}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy === 'confirm'
              ? t('planilla.importing')
              : preview.errorCount > 0
                ? t('planilla.confirmSkip')
                : t('planilla.confirm')}
          </button>
        </div>
      )}
    </>
  )
}
