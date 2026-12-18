// Layout: KpiCard (los tableros muestran hasta 4)
const META = {
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  neutral: 'pl-0 font-medium text-muted'
}

export default function KpiCard({ label, sub, value, hint, tone = 'neutral', art }) {
  return (
    <article className="kpi-card">
      <div>
        <div className="kpi-title">{label}</div>
        {sub && <div className="kpi-subtitle">{sub}</div>}
      </div>
      <div className="kpi-bottom">
        <div>
          <div className="kpi-value">{value}</div>
          {hint && <span className={`kpi-meta ${META[tone] ?? META.neutral}`}>{hint}</span>}
        </div>
        {art}
      </div>
    </article>
  )
}