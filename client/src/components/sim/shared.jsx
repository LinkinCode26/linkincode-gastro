export const QUICK = [5, 10, 20, 30]
export const card = 'rounded-card border border-border bg-surface p-4 shadow-card'
export const fieldClass =
  'rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-brand'
export const newRow = () => ({ ingredientId: '', percent: '10' })
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
export const pctWidth = (v) => `${clamp(v ?? 0, 0, 100)}%`

export function Step({ n, children }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-semibold">
      <span className="grid size-6 place-items-center rounded-full bg-brand text-xs font-bold text-white">
        {n}
      </span>
      {children}
    </h2>
  )
}


// Dos barras (antes / después) sobre una escala de 0 a 100 % de margen, con la meta marcada.
export function ImpactBars({ before, after, target }) {
  const low = after < target
  return (
    <div className="relative space-y-1" aria-hidden="true">
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-slate-300" style={{ width: pctWidth(before) }} />
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${low ? 'bg-danger' : 'bg-ok'}`}
          style={{ width: pctWidth(after) }}
        />
      </div>
      <span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-ink/70" style={{ left: pctWidth(target) }} />
    </div>
  )
}
