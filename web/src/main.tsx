import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import { WalletProvider } from './lib/wallet'
import Landing from './pages/Landing'
import { MarkPulse } from './components/Mark'

const AppShell = lazy(() => import('./pages/app/AppShell'))
const Tour = lazy(() => import('./pages/app/Tour'))
const Ledger = lazy(() => import('./pages/app/Ledger'))
const Donor = lazy(() => import('./pages/app/Donor'))
const Agency = lazy(() => import('./pages/app/Agency'))
const Auditor = lazy(() => import('./pages/app/Auditor'))
const Recipient = lazy(() => import('./pages/app/Recipient'))

const Loading = () => (
  <div className="grid min-h-[60vh] place-items-center">
    <MarkPulse size={48} />
  </div>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WalletProvider>
      <BrowserRouter>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/app" element={<AppShell />}>
              <Route index element={<Tour />} />
              <Route path="ledger" element={<Ledger />} />
              <Route path="donor" element={<Donor />} />
              <Route path="agency" element={<Agency />} />
              <Route path="auditor" element={<Auditor />} />
              <Route path="recipient" element={<Recipient />} />
            </Route>
            <Route path="*" element={<Landing />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </WalletProvider>
  </StrictMode>,
)
