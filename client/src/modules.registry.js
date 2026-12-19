// Rutas (React.lazy), menús y widgets por módulo.
// Agregar un módulo = agregar una entrada acá y su manifiesto en el servidor.
import { lazy } from 'react'
import {
  ChartColumn, Boxes, Gift,
  Table2, Zap, TrendingUp, Scale, Package, Trash2, QrCode, Clock, Megaphone, ShieldCheck
} from 'lucide-react'

// sections: cada una es una pantalla del módulo. path '' = la pantalla principal.
// label es una clave de texto (pasa por terminology del tenant).
export const MODULES = [
  {
    id: 'margin',
    path: '/margin',
    icon: ChartColumn,
    permission: 'margin:read',
    Component: lazy(() => import('./modules/margin/MarginRoutes.jsx')),
    sections: [
      { id: 'dishes', path: '', icon: Table2, label: 'escandallo', permission: 'margin:read' },
      { id: 'sim', path: 'simulador', icon: Zap, label: 'margin.sim.title', permission: 'margin:simulate' },
      { id: 'history', path: 'historial', icon: TrendingUp, label: 'margin.history.title', permission: 'margin:read' }
    ]
  },
  {
    id: 'flow',
    path: '/flow',
    icon: Boxes,
    permission: 'flow:read',
    Component: lazy(() => import('./modules/flow/FlowHome.jsx')),
    sections: [
      { id: 'audit', path: '', icon: Scale, label: 'stockTeoricoVsFisico', permission: 'flow:read' },
      { id: 'stock', path: 'stock', icon: Package, label: 'flow.stock.title', permission: 'flow:read' },
      { id: 'waste', path: 'mermas', icon: Trash2, label: 'merma', permission: 'flow:read' }
    ]
  },
  {
    id: 'loyal',
    path: '/loyal',
    icon: Gift,
    permission: 'loyal:stamp',
    Component: lazy(() => import('./modules/loyal/LoyalHome.jsx')),
    sections: [
      { id: 'counter', path: '', icon: QrCode, label: 'loyal.tabs.counter', permission: 'loyal:stamp' },
      { id: 'inactive', path: 'inactivos', icon: Clock, label: 'loyal.tabs.inactive', permission: 'loyal:campaign' },
      { id: 'campaigns', path: 'novedades', icon: Megaphone, label: 'loyal.tabs.campaigns', permission: 'loyal:campaign' },
      { id: 'requests', path: 'pedidos', icon: ShieldCheck, label: 'loyal.tabs.requests', permission: 'loyal:data' }
    ]
  }
]

/** Módulos activos para el tenant y permitidos para el rol. */
export const visibleModules = (config, permissions) =>
  MODULES.filter((m) => config?.modules?.[m.id] && permissions.includes(m.permission))

/** Pantallas del módulo que el rol puede ver. */
export const visibleSections = (mod, permissions) =>
  mod.sections.filter((s) => permissions.includes(s.permission))

export const sectionTo = (mod, s) => (s.path ? `${mod.path}/${s.path}` : mod.path)
