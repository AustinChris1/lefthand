import { motion } from 'framer-motion'
import { Building2, Compass, HandCoins, HeartHandshake, Landmark, LogOut, ScanEye, TriangleAlert, Wallet } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { GasDrip } from '../../components/GasDrip'
import { Logo } from '../../components/Mark'
import { Button, ThemeToggle, cx } from '../../components/ui'
import { isDeployed, lefthandAddress } from '../../lib/config'
import { addrUrl, short } from '../../lib/format'
import { useWallet } from '../../lib/wallet'

const tabs = [
  { to: '/app', label: 'Tour', icon: Compass, end: true },
  { to: '/app/ledger', label: 'Ledger', icon: Landmark },
  { to: '/app/donor', label: 'Donor', icon: HandCoins },
  { to: '/app/agency', label: 'Agency', icon: Building2 },
  { to: '/app/auditor', label: 'Auditor', icon: ScanEye },
  { to: '/app/recipient', label: 'Recipient', icon: HeartHandshake },
]

export function WalletButton() {
  const { account, connect, disconnect, wrongChain, switchChain } = useWallet()
  if (!account)
    return (
      <Button icon={<Wallet className="size-4" />} onClick={connect}>
        Connect
      </Button>
    )
  if (wrongChain)
    return (
      <Button variant="accent" icon={<TriangleAlert className="size-4" />} onClick={switchChain}>
        Switch to BSC testnet
      </Button>
    )
  return (
    <Button variant="ghost" onClick={disconnect} title="Disconnect" icon={<span className="size-2 rounded-full bg-ok" />}>
      <span className="cipher">{short(account)}</span>
      <LogOut className="size-3.5 text-muted" />
    </Button>
  )
}

export default function AppShell() {
  const loc = useLocation()
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-ground/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Lefthand home" className="mr-2">
            <Logo size={26} />
          </Link>
          <nav className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  cx('relative flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition', isActive ? 'text-ground' : 'text-muted hover:text-ink')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    <t.icon className="relative size-4" />
                    <span className="relative">{t.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <GasDrip />
            <WalletButton />
          </div>
        </div>
      </header>
      {!isDeployed && (
        <div className="border-b border-line bg-warn/10">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 text-sm text-warn sm:px-6">
            <TriangleAlert className="size-4" /> Contracts not configured for this build.
          </div>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <Outlet />
        </motion.div>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-10 text-xs text-muted sm:px-6">
        <span>BNB Smart Chain testnet · Zama FHEVM</span>
        {lefthandAddress && (
          <a className="cipher hover:text-ink" href={addrUrl(lefthandAddress)} target="_blank" rel="noreferrer">
            Lefthand {short(lefthandAddress, 6)}
          </a>
        )}
      </footer>
    </div>
  )
}
