// Carga de planillas: no depende de un módulo en particular, solo del permiso import:write
import { useNavigate } from 'react-router-dom'
import InvoiceParserCSV from '../components/InvoiceParserCSV.jsx'
import PageHead from '../components/layout/PageHead.jsx'
import { useTenantConfig } from '../hooks/useTenantConfig.js'

export default function ImportView() {
  const { t } = useTenantConfig()
  const navigate = useNavigate()
  return (
    <div className="space-y-6">
      <PageHead title={t('planilla.button')} />
      <InvoiceParserCSV onClose={() => navigate('/')} />
    </div>
  )
}
