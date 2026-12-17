// Enrutador principal y activación modular por suscripción
import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useMatch } from 'react-router-dom'
import { TenantConfigProvider } from './context/TenantConfigContext.jsx'
import { useTenantConfig } from './hooks/useTenantConfig.js'
import { visibleModules } from './modules.registry.js'
import AuthModal from './components/AuthModal.jsx'
import Header from './components/layout/Header.jsx'
import ModuleTabs from './components/layout/ModuleTabs.jsx'
import Sidebar from './components/layout/Sidebar.jsx'


// La tarjeta del cliente se abre sin login (/tarjeta/:código) y carga aparte.
const PublicCardView = lazy(() => import('./views/PublicCardView.jsx'))

function Home() {
  const { config, permissions, user, t } = useTenantConfig()
  const modules = visibleModules(config, permissions)
  return (
    <section>
      <h1 className="text-2xl font-semibold">Hola, {user.name}</h1>
      <h2 className="mt-6 mb-2 text-sm font-medium text-muted">{t('app.activeModules')}</h2>
      {modules.length === 0 ? (
        <p className="text-muted">{t('app.noModules')}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {modules.map((m) => (
            <li key={m.id} className="rounded-pill bg-brand-soft px-3 py-1 text-sm text-brand">
              {t(`modules.${m.id}`)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Shell() {
  const { config, permissions, t } = useTenantConfig()
  const modules = visibleModules(config, permissions)
  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <ModuleTabs />
        <main className="flex-1 p-6">
          <Suspense fallback={<p className="text-muted">{t('app.loading')}</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              {modules.map((m) => (
                <Route key={m.id} path={`${m.path}/*`} element={<m.Component />} />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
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
