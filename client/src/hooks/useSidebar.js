// Hook: estado del menú lateral (colapsado en escritorio, cajón abierto en celular)
import { useCallback, useEffect, useState } from 'react'

const KEY = 'gastro.sidebar.collapsed'
const MOBILE = '(max-width: 1024px)'

export function useSidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1'
    } catch {
      return false
    }
  })
  const [open, setOpen] = useState(false) // cajón abierto (solo en celular)
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE).matches)

  useEffect(() => {
    const mq = window.matchMedia(MOBILE)
    const onChange = () => {
      setMobile(mq.matches)
      setOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Con el cajón abierto no se desplaza la página y Escape lo cierra.
  useEffect(() => {
    if (!open) return
    document.body.classList.add('drawer-open')
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('drawer-open')
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = useCallback(() => {
    if (mobile) return setOpen((v) => !v)
    const next = !collapsed
    setCollapsed(next)
    try {
      localStorage.setItem(KEY, next ? '1' : '0')
    } catch {
      /* sin almacenamiento: el menú no recuerda su estado */
    }
  }, [mobile, collapsed])

  const openMenu = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])

  return { collapsed, open, mobile, expanded: mobile ? open : !collapsed, toggle, openMenu, close }
}