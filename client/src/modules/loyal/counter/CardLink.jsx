import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { cardUrl } from '../../../services/loyalLinks.js'

export function StampDots({ stamps, total }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <li
          key={i}
          className={`grid size-6 place-items-center rounded-full border text-[10px] ${
            i < stamps ? 'border-brand bg-brand text-white' : 'border-border bg-surface text-muted'
          }`}
        >
          {i < stamps ? '✓' : i + 1}
        </li>
      ))}
    </ul>
  )
}

export function CardLink({ code }) {
  const { t } = useTenantConfig()
  const [copied, setCopied] = useState(false)
  const url = cardUrl(code)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin permiso del portapapeles: el cliente puede escanear el QR */
    }
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-brand">{t('loyal.counter.link')}</summary>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <QRCodeSVG value={url} size={132} marginSize={2} />
        <div className="max-w-xs space-y-2">
          <p className="text-muted">{t('loyal.counter.linkHint')}</p>
          <button type="button" className="text-brand" onClick={copy}>
            {copied ? t('loyal.counter.copied') : t('loyal.counter.copy')}
          </button>
        </div>
      </div>
    </details>
  )
}
