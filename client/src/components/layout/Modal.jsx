// Layout: Modal (portal a body; en celular se abre como hoja desde abajo)
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useTenantConfig } from '../../hooks/useTenantConfig.js'

export default function Modal({ onClose, label, size = 'max-w-3xl', children }) {
  const { t } = useTenantConfig()
  const panel = useRef(null)
  const latest = useRef(onClose)

  useEffect(() => {
    latest.current = onClose
  })

  useEffect(() => {
    const opener = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    const onKey = (e) => e.key === 'Escape' && latest.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      opener?.focus?.()
    }
  }, [])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`relative max-h-[92dvh] w-full ${size} overflow-y-auto rounded-t-2xl border border-border bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl outline-none sm:rounded-card sm:p-6`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('app.close')}
          className="icon-btn absolute top-3 right-3 z-10"
        >
          <X size={16} aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>,
    document.body
  )
}