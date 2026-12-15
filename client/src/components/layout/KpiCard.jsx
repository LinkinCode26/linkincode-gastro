// Layout: KpiCard (los tableros muestran hasta 4)
const TONES = { ok: 'text-ok', warn: 'text-warn', danger: 'text-danger', neutral: 'text-ink' }

export default function KpiCard({ label, value, hint, tone = 'neutral' }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4 shadow-card">
      <div className="text-sm text-muted">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${TONES[tone] ?? TONES.neutral}`}>
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  )
}
