// [GastroMargin] Trazabilidad de variación de costos por plato
// points: [{ at, value }] ordenados por fecha ascendente.
const W = 600
const PAD = { l: 8, r: 8, t: 12, b: 12 }

export default function PriceHistoryChart({
  points,
  format = String,
  emptyText,
  locale = 'es-AR',
  height = 150
}) {
  if (points.length < 2) return <p className="text-sm text-muted">{emptyText}</p>

  const values = points.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const times = points.map((p) => new Date(p.at).getTime())
  const tSpan = times.at(-1) - times[0] || 1
  const x = (i) => PAD.l + ((times[i] - times[0]) / tSpan) * (W - PAD.l - PAD.r)
  const y = (v) => PAD.t + (1 - (v - min) / span) * (height - PAD.t - PAD.b)
  const path = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(' ')
  const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: '2-digit' })
  const label = (p) => `${date.format(new Date(p.at))}: ${format(p.value)}`

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full"
        role="img"
        aria-label={`${label(points[0])} → ${label(points.at(-1))}`}
      >
        <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth="2" />
        {points.map((p, i) => (
          <circle key={p.at} cx={x(i)} cy={y(p.value)} r="3.5" fill="var(--color-brand)">
            <title>{label(p)}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-muted">
        <span>{date.format(new Date(points[0].at))}</span>
        <span className="tabular-nums">
          {format(min)} – {format(max)}
        </span>
        <span>{date.format(new Date(points.at(-1).at))}</span>
      </figcaption>
    </figure>
  )
}