// Enrutador principal y activación modular por suscripción
import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useMatch } from 'react-router-dom'
import { TenantConfigProvider } from './context/TenantConfigContext.jsx'
import { useTenantConfig } from './hooks/useTenantConfig.js'
import { useSidebar } from './hooks/useSidebar.js'
import { visibleModules } from './modules.registry.js'
import AuthModal from './components/AuthModal.jsx'
import Header from './components/layout/Header.jsx'
import BottomNav from './components/layout/BottomNav.jsx'
import Sidebar from './components/layout/Sidebar.jsx'
import HomeView from './views/HomeView.jsx'


// La tarjeta del cliente se abre sin login (/tarjeta/:código) y carga aparte.
const PublicCardView = lazy(() => import('./views/PublicCardView.jsx'))
const SettingsView = lazy(() => import('./views/SettingsView.jsx'))
const ImportView = lazy(() => import('./views/ImportView.jsx'))

function Shell() {
  const { config, permissions, t } = useTenantConfig()
  const modules = visibleModules(config, permissions)
  const menu = useSidebar()
  const canImport =
    permissions.includes('import:write') && (config.modules.margin || config.modules.flow)
  return (
    <div className="app-shell" data-collapsed={menu.collapsed} data-drawer={menu.open}>
      <div className="sidebar-overlay" onClick={menu.close} aria-hidden="true" />
      <Sidebar collapsed={menu.collapsed && !menu.mobile} onClose={menu.close} />
      <div className="main-wrapper" inert={menu.mobile && menu.open}>
        <Header onToggleMenu={menu.toggle} menuExpanded={menu.expanded} />
        <main className="content">
          <Suspense fallback={<p className="text-muted">{t('app.loading')}</p>}>
            <Routes>
              <Route path="/" element={<HomeView />} />
              {canImport && <Route path="/importar" element={<ImportView />} />}
              {modules.map((m) => (
                <Route key={m.id} path={`${m.path}/*`} element={<m.Component />} />
              ))}
              {permissions.includes('config:write') && (
                <Route path="/ajustes" element={<SettingsView />} />
              )}              
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <BottomNav onOpenMenu={menu.openMenu} />
    </div>
  )
}

function Gate() {
  const { status, error, reload, t } = useTenantConfig()
  const card = useMatch('/tarjeta/:code')
  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-muted">
        {t('app.loading')}
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas p-4 text-center">
        <p className="text-danger">{error}</p>
        <button type="button" onClick={reload} className="rounded-lg bg-brand px-4 py-2 text-white">
          {t('app.retry')}
        </button>
      </div>
    )
  }
  if (card) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-canvas text-muted">
            {t('app.loading')}
          </div>
        }
      >
        <PublicCardView code={card.params.code} />
      </Suspense>
    )
  }
  return status === 'anon' ? <AuthModal /> : <Shell />
}

export default function App() {
  return (
    <BrowserRouter>
      <TenantConfigProvider>
        <Gate />
      </TenantConfigProvider>
    </BrowserRouter>
  )
}
