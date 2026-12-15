// Rutas (React.lazy), menús y widgets por módulo.
// Agregar un módulo = agregar una entrada acá y su manifiesto en el servidor.
import { lazy } from 'react'
import { ChartColumn, Boxes, Gift } from 'lucide-react'

export const MODULES = [
  {
    id: 'margin',
    path: '/margin',
    icon: ChartColumn,
    permission: 'margin:read',
    Component: lazy(() => import('./modules/margin/MarginHome.jsx'))
  },
  {
    id: 'flow',
    path: '/flow',
    icon: Boxes,
    permission: 'flow:read',
    Component: lazy(() => import('./modules/flow/FlowHome.jsx'))
  },
  {
    id: 'loyal',
    path: '/loyal',
    icon: Gift,
    permission: 'loyal:stamp',
    Component: lazy(() => import('./modules/loyal/LoyalHome.jsx'))
  }
]

/** Módulos activos para el tenant y permitidos para el rol. */
export const visibleModules = (config, permissions) =>
  MODULES.filter((m) => config?.modules?.[m.id] && permissions.includes(m.permission))
