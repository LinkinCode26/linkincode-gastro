// [GastroLoyal] Tarjeta digital de sellos con QR. La ve el cliente en su celular.
import { QRCodeSVG } from 'qrcode.react'
import { useTenantConfig } from '../hooks/useTenantConfig.js'
import { fill } from '../hooks/useFormat.js'
import { formatCode } from '../services/loyalLinks.js'

export default function QRStampCard({ card }) {
  const { t, brand } = useTenantConfig()
  const dots = Array.from({ length: card.stampsPerReward }, (_, i) => i < card.stamps)
  return (
    <section className="rounded-card border border-border bg-surface p-5 shadow-card">
      <p className="text-sm text-muted">{brand?.name}</p>
      <h1 className="text-xl font-semibold">{card.name}</h1>
      <ul className="my-4 grid grid-cols-5 gap-2" aria-hidden="true">
        {dots.map((filled, i) => (
          <li
            key={i}
            className={`flex aspect-square items-center justify-center rounded-full border text-sm ${
              filled ? 'border-brand bg-brand text-white' : 'border-border text-muted'
            }`}
          >
            {filled ? '✓' : i + 1}
          </li>
        ))}
      </ul>
      <p className="text-sm font-medium">
        {fill(t('loyal.card.progress'), { n: card.stamps, total: card.stampsPerReward })}
      </p>
      {card.rewardsAvailable > 0 && (
        <p className="mt-2 rounded-lg bg-ok/10 px-3 py-2 text-sm font-medium text-ok">
          {fill(t('loyal.card.rewards'), { n: card.rewardsAvailable })}
        </p>
      )}
      <div className="mt-5 flex flex-col items-center gap-2 border-t border-border pt-5">
        <QRCodeSVG value={card.code} size={176} marginSize={2} />
        <p className="font-mono text-lg tracking-widest">{formatCode(card.code)}</p>
        <p className="text-center text-xs text-muted">{t('loyal.card.showQr')}</p>
      </div>
    </section>
  )
}