// [GastroLoyal] Lector de QR con la cámara. Usa BarcodeDetector (Chrome y Android); donde no
// existe (Safari) el mostrador cae al código escrito a mano.
import { useEffect, useRef, useState } from 'react'
import { useTenantConfig } from '../hooks/useTenantConfig.js'

export const canScan = () =>
  typeof window !== 'undefined' &&
  'BarcodeDetector' in window &&
  Boolean(navigator.mediaDevices?.getUserMedia)

export default function QRScanner({ onCode, onClose }) {
  const { t } = useTenantConfig()
  const video = useRef(null)
  const latest = useRef(onCode)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    latest.current = onCode
  })

  useEffect(() => {
    let stream
    let frame
    let stopped = false
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped) {
          stream.getTracks().forEach((tr) => tr.stop())
          return
        }
        video.current.srcObject = stream
        await video.current.play()
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        const scan = async () => {
          if (stopped) return
          try {
            const [hit] = await detector.detect(video.current)
            if (hit?.rawValue) return latest.current(hit.rawValue)
          } catch {
            /* el cuadro todavía no está listo: se reintenta */
          }
          frame = requestAnimationFrame(scan)
        }
        scan()
      } catch {
        setFailed(true)
      }
    }
    start()
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [])

  return (
    <div className="space-y-2">
      {failed ? (
        <p role="alert" className="text-sm text-danger">
          {t('loyal.counter.cameraError')}
        </p>
      ) : (
        <video
          ref={video}
          muted
          playsInline
          className="aspect-square w-full max-w-sm rounded-lg bg-ink object-cover"
        />
      )}
      <button type="button" onClick={onClose} className="text-sm text-muted hover:text-ink">
        {t('loyal.counter.closeScan')}
      </button>
    </div>
  )
}