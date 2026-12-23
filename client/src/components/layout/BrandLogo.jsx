// Layout: BrandLogo (logo del comercio o, si no tiene, la marca de LinkinCode)
import { useId } from 'react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'

export default function BrandLogo({ size = 24, logo: logoProp }) {
  const { config } = useTenantConfig()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '') // ids únicos: el logo se dibuja más de una vez
  const blue = `${uid}-blue`
  const cyan = `${uid}-cyan`
  const logo = logoProp ?? config?.branding?.logo

  return (
    <span className="brand-logo" aria-hidden="true">
      {logo ? (
        <img src={logo} alt="" className="h-full w-full object-cover" />
      ) : (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <defs>
            <linearGradient id={blue} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <linearGradient id={cyan} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
          </defs>
          <path d="M5 5V19H19" stroke={`url(#${blue})`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 5L12 12" stroke="#1e40af" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5 19L19 5M12 12L19 19" stroke={`url(#${cyan})`} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="5" cy="5" r="2.6" fill="#0b192c" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="5" cy="5" r=".9" fill="#e0f2fe" />
          <circle cx="5" cy="19" r="2.6" fill="#0b192c" stroke="#3b82f6" strokeWidth="1.6" />
          <circle cx="5" cy="19" r=".9" fill="#e0f2fe" />
          <circle cx="19" cy="19" r="2.6" fill="#0b192c" stroke="#2563eb" strokeWidth="1.6" />
          <circle cx="19" cy="19" r=".9" fill="#e0f2fe" />
          <circle cx="12" cy="12" r="2.8" fill="#0b192c" stroke="#22d3ee" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="1" fill="#fff" />
          <circle cx="19" cy="5" r="2.6" fill="#06b6d4" stroke="#22d3ee" strokeWidth="1.3" />
          <circle cx="19" cy="5" r="1.1" fill="#fff" />
        </svg>
      )}
    </span>
  )
}