// Importador universal de compras, recetas y ventas (CSV genérico).
// Adaptadores de Fudo, Maxirest y Bistrosoft: bajo demanda (ROADMAP §9).
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill } from '../hooks/useFormat.js'
import { TYPES, needsBranch, downloadTemplate, fieldClass } from './planilla/helpers.js'
import usePlanilla from './planilla/usePlanilla.js'
import Preview from './planilla/Preview.jsx'

export default function InvoiceParserCSV({ onImported, onClose }) {
  const { t, config, branches } = useTenantConfig()
  const { decimalSeparator } = config.pos.localeFormat

  const { type, branch, file, preview, result, setResult, busy, error, onPick, changeType, changeBranch, confirm } =
    usePlanilla(onImported)

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-card">
      <header className="flex items-center gap-3">
        <h2 className="text-lg font-semibold">{t('importarCsv')}</h2>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto text-sm text-muted hover:text-ink"
        >
          {t('planilla.close')}
        </button>
      </header>
      <p className="text-sm text-muted">{t('planilla.intro')}</p>

      <div>
        <div className="mb-2 text-sm font-medium text-muted">{t('planilla.type')}</div>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((tp) => (
            <button
              key={tp}
              type="button"
              disabled={busy !== null}
              aria-pressed={type === tp}
              onClick={() => changeType(tp)}
              className={`rounded-lg border px-3 py-1.5 text-sm disabled:opacity-60 ${
                type === tp
                  ? 'border-brand bg-brand-soft font-medium text-brand'
                  : 'border-border text-muted hover:text-ink'
              }`}
            >
              {t(`planilla.types.${tp}`)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          {t(`planilla.columns.${type}`)}{' '}
          <button
            type="button"
            className="text-brand"
            onClick={() => downloadTemplate(type, decimalSeparator)}
          >
            {t('planilla.template')}
          </button>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {needsBranch(type) && branches.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-muted">
            {t('planilla.branch')}
            <select
              className={fieldClass}
              value={branch}
              disabled={busy !== null}
              onChange={(e) => changeBranch(e.target.value)}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label
          className={`cursor-pointer rounded-lg bg-brand px-4 py-1.5 text-sm font-medium text-white focus-within:outline-2 ${
            busy !== null ? 'opacity-60' : ''
          }`}
        >
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={busy !== null}
            onChange={onPick}
          />
          {t('planilla.pick')}
        </label>
        {file && <span className="text-sm text-muted">{file.name}</span>}
      </div>

      {busy === 'preview' && <p className="text-sm text-muted">{t('planilla.reading')}</p>}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <Preview {...{ preview, type, busy, confirm }} />

      {result && (
        <div className="space-y-1 rounded-lg bg-brand-soft p-3 text-sm">
          <p className="font-medium text-ok">{fill(t('planilla.done'), { n: result.imported })}</p>
          {result.skipped > 0 && <p>{fill(t('planilla.skippedRows'), { n: result.skipped })}</p>}
          {result.newIngredients > 0 && (
            <p>{fill(t('planilla.doneIngredients'), { n: result.newIngredients })}</p>
          )}
          {result.priceChanges > 0 && (
            <p>{fill(t('planilla.doneChanges'), { n: result.priceChanges })}</p>
          )}
          {result.recipes > 0 && <p>{fill(t('planilla.doneRecipes'), { n: result.recipes })}</p>}
          <button type="button" className="text-brand" onClick={() => setResult(null)}>
            {t('planilla.again')}
          </button>
        </div>
      )}
    </section>
  )
}