// Mini gráficos de los KPIs: área, barras y anillo de progreso (colores de la marca del tenant)
import { useId } from 'react'

const clean = (values) => values.filter((v) => v != null)

export function AreaSpark({ values, w = 78, h = 36 }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const pts = clean(values)
  if (pts.length < 2) return null
  const mn = Math.min(...pts)
  const rg = Math.max(...pts) - mn || 1
  const p = pts.map((v, i) => [2 + (i * (w - 8)) / (pts.length - 1), h - 6 - ((v - mn) / rg) * (h - 14)])
  const line = p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('')
  const last = p.at(-1)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">
          <stop style={{ stopColor: 'var(--color-brand)', stopOpacity: 0.25 }} />
          <stop offset="1" style={{ stopColor: 'var(--color-brand)', stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <path d={`${line}L${last[0].toFixed(1)} ${h - 1}L${p[0][0].toFixed(1)} ${h - 1}Z`} fill={`url(#${id})`} />
      <path d={line} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: 'var(--color-brand)' }} />
      <circle cx={last[0].toFixed(1)} cy={last[1].toFixed(1)} r="3" style={{ fill: 'var(--color-brand)' }} />
    </svg>
  )
}

export function BarSpark({ values }) {
  const pts = clean(values)
  if (pts.length < 2) return null
  const mn = Math.min(...pts)
  const rg = Math.max(...pts) - mn || 1
  const width = 2 + pts.length * 12
  return (
    <svg width={width} height="44" viewBox={`0 0 ${width} 44`} aria-hidden="true" className="shrink-0">
      {pts.map((v, i) => {
        const bar = 12 + ((v - mn) / rg) * 30
        return (
          <rect
            key={i}
            x={2 + i * 12}
            y={(44 - bar).toFixed(1)}
            width="7"
            height={bar.toFixed(1)}
            rx="2"
            style={{ fill: 'var(--color-brand)', opacity: 0.35 + 0.65 * (i / (pts.length - 1)) }}
          />
        )
      })}
    </svg>
  )
}

export function Ring({ value }) {
  const c = 113.1
  const q = Math.min(1, Math.max(0, value))
  const pct = Math.round(q * 100)
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="shrink-0" role="img" aria-label={`${pct} %`}>
      <circle cx="23" cy="23" r="18" fill="none" stroke="#e2e8f0" strokeWidth="4.5" />
      <circle
        cx="23"
        cy="23"
        r="18"
        fill="none"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={(c * (1 - q)).toFixed(1)}
        transform="rotate(-90 23 23)"
        style={{ stroke: 'var(--color-brand)' }}
      />
      <text x="23" y="26.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
        {pct}%
      </text>
    </svg>
  )
}

const BADGE = {
  brand: 'bg-brand-soft text-brand',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger'
}

export function IconBadge({ icon: Icon, tone = 'brand' }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-[46px] shrink-0 place-items-center rounded-full ${BADGE[tone] ?? BADGE.brand}`}
    >
      <Icon size={22} />
    </span>
  )
}