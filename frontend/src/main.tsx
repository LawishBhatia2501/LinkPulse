import { lazy, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { client, useData } from './api'
import { session } from './components/ui'
import Home from './pages/Home'
import './style.css'
const Auth = lazy(() => import('./pages/Auth'))
const Workspace = lazy(() => import('./pages/Workspace'))
const Info = lazy(() => import('./pages/Info'))
if (localStorage.theme === 'light') document.documentElement.classList.add('light')
function App() {
  const { data: user, isLoading, error } = useData('/me')
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
    else document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [pathname, hash])
  const loading = (
    <div className="skeleton" role="status">
      Loading LinkPulse…
    </div>
  )
  return (
    <session.Provider value={user}>
      <Suspense fallback={loading}>
        <Routes>
          <Route path="/" element={<Home />} />
          {(['register', 'login', 'forgot', 'reset'] as const).map((mode) => (
            <Route key={mode} path={'/' + mode} element={<Auth key={mode} mode={mode} />} />
          ))}
          <Route
            path="/app/*"
            element={
              isLoading ? (
                loading
              ) : error ? (
                <main className="centerPage">
                  Unable to connect. <button onClick={() => location.reload()}>Retry</button>
                </main>
              ) : user ? (
                <Workspace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          {['/help', '/terms', '/privacy', '/expired', '/unlock/:code', '/preview/:code', '*'].map(
            (path) => (
              <Route key={path} path={path} element={<Info />} />
            ),
          )}
        </Routes>
      </Suspense>
      <Toaster richColors position="bottom-right" />
    </session.Provider>
  )
}
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>
    </BrowserRouter>
  </MotionConfig>,
)
