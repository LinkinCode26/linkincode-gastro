// [GastroLoyal] Campañas: solo llegan a quienes aceptaron novedades y cada mensaje lleva el link de baja.
// El envío es manual (WhatsApp o correo desde el dispositivo del dueño); la app marca lo enviado.
import { useTenantConfig } from '../../hooks/useTenantConfig.js'
import { fill } from '../../hooks/useFormat.js'
import DataTable from '../../components/layout/DataTable.jsx'
import useCampaigns from './campaigns/useCampaigns.js'
import CampaignForm from './campaigns/CampaignForm.jsx'


export default function CampaignsPanel({ draft }) {
  const { t } = useTenantConfig()
  const { list, detail, setDetail, openId, setOpenId, form, setForm, busy, error, date, create, markSent, linkFor } =
    useCampaigns(draft)

  const listColumns = [
    { key: 'name', header: t('loyal.campaigns.col.name') },
    {
      key: 'audience',
      header: t('loyal.campaigns.col.audience'),
      render: (c) => t(`loyal.campaigns.audiences.${c.audience}`)
    },
    {
      key: 'channel',
      header: t('loyal.campaigns.col.channel'),
      render: (c) => t(`loyal.campaigns.channels.${c.channel}`)
    },
    {
      key: 'createdAt',
      header: t('loyal.campaigns.col.date'),
      render: (c) => date.format(new Date(c.createdAt))
    },
    {
      key: 'sent',
      header: t('loyal.campaigns.col.sent'),
      align: 'right',
      render: (c) => `${c.sent} / ${c.total}`
    },
    {
      key: 'open',
      header: t('loyal.campaigns.col.action'),
      render: (c) => (
        <button type="button" className="text-brand" onClick={() => setOpenId(c.id)}>
          {t('loyal.campaigns.open')}
        </button>
      )
    }
  ]

  const recipientColumns = detail && [
    {
      key: 'name',
      header: t('loyal.campaigns.col.customer'),
      render: (r) => r.name ?? '—'
    },
    {
      key: 'contact',
      header: t('loyal.campaigns.col.contact'),
      render: (r) => (r.excluded ? '—' : detail.channel === 'email' ? r.email : `+${r.phone}`)
    },
    {
      key: 'action',
      header: t('loyal.campaigns.col.action'),
      render: (r) =>
        r.excluded ? (
          <span className="text-xs text-muted">{t('loyal.campaigns.excluded')}</span>
        ) : (
          <span className="flex items-center gap-3">
            {r.sentAt && <span className="text-xs text-ok">{t('loyal.campaigns.sentLabel')}</span>}
            <a
              href={linkFor(r)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand"
              onClick={() => markSent(r.customerId)}
            >
              {r.sentAt ? t('loyal.campaigns.sendAgain') : t('loyal.campaigns.send')}
            </a>
          </span>
        )
    }
  ]

  return (
    <div className="space-y-6">
      <CampaignForm {...{ create, form, setForm, error, busy }} />

      {detail && openId && (
        <section className="space-y-3 rounded-card border border-border bg-surface p-4 shadow-card">
          <header className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold">{detail.name}</h3>
            <span className="text-sm text-muted">
              {fill(t('loyal.campaigns.summary'), { sent: detail.sent, total: detail.total })}
            </span>
            <button
              type="button"
              className="ml-auto text-sm text-muted hover:text-ink"
              onClick={() => {
                setOpenId(null)
                setDetail(null)
              }}
            >
              {t('loyal.campaigns.close')}
            </button>
          </header>
          <DataTable columns={recipientColumns} rows={detail.recipients} rowKey="customerId" />
        </section>
      )}

      <DataTable columns={listColumns} rows={list} empty={t('loyal.campaigns.empty')} />
    </div>
  )
}