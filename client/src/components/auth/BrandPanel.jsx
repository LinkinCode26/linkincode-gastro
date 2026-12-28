import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import BrandLogo from '../layout/BrandLogo.jsx'

export default function BrandPanel({ brand }) {
  const { t } = useTenantConfig()
  return (
    <>
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(160deg,#0c1727_0%,#0f1c30_100%)] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-brand/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 size-72 rounded-full bg-sky-400/10 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <BrandLogo size={26} logo={brand?.logo} />
          <span className="text-lg font-bold tracking-tight">{brand?.name}</span>
        </div>
        <div className="relative max-w-md space-y-3">
          <p className="text-3xl leading-tight font-bold tracking-tight">{t('auth.pitch')}</p>
          <p className="text-sm text-[#a9b7cc]">{t('app.tagline')}</p>
        </div>
        <p className="relative text-xs text-[#647794]">LinkinCode v1.0</p>
      </aside>
    </>
  )
}
