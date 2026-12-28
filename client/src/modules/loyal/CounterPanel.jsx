// [GastroLoyal] Mostrador: buscar o escanear al cliente, sellar, canjear y registrar clientes nuevos.
import { UserPlus } from 'lucide-react'
import { CODE_LENGTH, normalizeCode } from '../../services/loyalLinks.js'
import QRScanner, { canScan } from '../../components/QRScanner.jsx'
import Modal from '../../components/layout/Modal.jsx'
import useCounter from './counter/useCounter.js'
import RegisterForm from './counter/RegisterForm.jsx'
import CustomerCard from './counter/CustomerCard.jsx'
import CustomerList from './counter/CustomerList.jsx'
import { fieldClass, primaryBtn, ghostBtn, boxClass } from './counter/styles.js'

export default function CounterPanel({ onChanged }) {
  const counter = useCounter(onChanged)
  const { t, q, setQ, scanning, setScanning, busy, error, setError, registering,
    setRegistering, setCurrent, changed, act } = counter

  return (
    <div className="space-y-6">
      <section className={boxClass}>
         <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">{t('loyal.counter.title')}</h2>
          <button
            type="button"
            className={`${ghostBtn} ml-auto inline-flex items-center gap-2`}
            onClick={() => setRegistering(true)}
          >
            <UserPlus size={16} aria-hidden="true" />
            {t('loyal.register.title')}
          </button>
        </div>
        <p className="text-sm text-muted">{t('loyal.counter.intro')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label={t('loyal.counter.search')}
            placeholder={t('loyal.counter.search')}
            className={`${fieldClass} min-w-56 flex-1`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {normalizeCode(q).length === CODE_LENGTH && (
            <button type="button" disabled={busy} className={primaryBtn} onClick={() => act('stamp', { code: q })}>
              {t('loyal.counter.stampCode')}
            </button>
          )}
          {canScan() ? (
            <button type="button" className={ghostBtn} onClick={() => setScanning((v) => !v)}>
              {t('loyal.counter.scan')}
            </button>
          ) : (
            <p className="text-xs text-muted">{t('loyal.counter.noScan')}</p>
          )}
        </div>

        {scanning && (
          <QRScanner
            onCode={(raw) => {
              setScanning(false)
              act('stamp', { code: raw })
            }}
            onClose={() => setScanning(false)}
          />
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <CustomerCard {...counter} />

        <CustomerList {...counter} />
      </section>

      {registering && (
        <Modal label={t('loyal.register.title')} size="max-w-2xl" onClose={() => setRegistering(false)}>
          <RegisterForm
            onCreated={(customer) => {
              setRegistering(false)
              setError(null)
              setCurrent({ customer, kind: 'created' })
              changed()
            }}
          />
        </Modal>
      )}
    </div>
  )
}
