import { useState, useEffect } from 'react'
import api, { errorMessage } from '../../../services/api.js'
import { useTenantConfig } from '../../../hooks/useTenantConfig.js'
import { fill } from '../../../hooks/useFormat.js'
import { cardUrl } from '../../../services/loyalLinks.js'
const AR_TZ = 'America/Argentina/Buenos_Aires'

export default function useCampaigns(draft) {
  const { t, config, brand } = useTenantConfig()
  const [list, setList] = useState([])
  const [detail, setDetail] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState({
    name: '',
    channel: 'whatsapp',
    audience: draft?.audience ?? 'inactive',
    message: ''
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const date = new Intl.DateTimeFormat(config.locale, { dateStyle: 'medium', timeZone: AR_TZ })

  useEffect(() => {
    let alive = true
    api
      .get('/loyal/campaigns')
      .then(({ data }) => alive && setList(data.items))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [reloadKey])

  useEffect(() => {
    if (!openId) return
    let alive = true
    api
      .get(`/loyal/campaigns/${openId}`)
      .then(({ data }) => alive && setDetail(data))
      .catch((err) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [openId, reloadKey])

  async function create(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.post('/loyal/campaigns', form)
      setForm((f) => ({ ...f, name: '', message: '' }))
      setOpenId(data.id)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const markSent = (customerId) =>
    api
      .post(`/loyal/campaigns/${openId}/sent/${customerId}`)
      .then(() => setReloadKey((k) => k + 1))
      .catch((err) => setError(errorMessage(err)))

  // El texto lleva el nombre y, al final, el link donde el cliente se da de baja.
  const messageFor = (r) =>
    `${detail.message.replaceAll('{nombre}', r.name.split(' ')[0])}\n\n${fill(
      t('loyal.campaigns.unsubscribe'),
      { url: cardUrl(r.cardCode) }
    )}`
  const linkFor = (r) => {
    const text = messageFor(r)
    return detail.channel === 'email'
      ? `mailto:${r.email}?subject=${encodeURIComponent(
          fill(t('loyal.campaigns.subject'), { name: brand?.name })
        )}&body=${encodeURIComponent(text)}`
      : `https://wa.me/${r.phone}?text=${encodeURIComponent(text)}`
  }
  return { list, detail, setDetail, openId, setOpenId, form, setForm, busy, error, date, create, markSent, linkFor }
}
