import { AnimatePresence, motion } from 'framer-motion'
import { Building2, CircleSlash, Eye, Globe, HeartHandshake, Loader2, Lock, ScanEye, ScanSearch, User, X } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import type { Address, Hex } from 'viem'
import { ACL_ADDRESS, checkAccess } from '../lib/acl'
import { addrUrl, short } from '../lib/format'
import { useWallet } from '../lib/wallet'
import { cx } from './ui'

export type InspectField = { label: string; type: string; handle: Hex }
type Col = { key: string; label: string; icon: ReactNode; account?: Address; pub?: boolean }

/** Live proof of confidentiality: every cell is an ACL read on BSC testnet, not a static claim. */
export function Inspector({
  title,
  fields,
  parties,
  onClose,
}: {
  title: string
  fields: InspectField[]
  parties: { agency?: Address; auditor?: Address; recipient?: Address }
  onClose: () => void
}) {
  const { account } = useWallet()
  const cols: Col[] = [
    { key: 'pub', label: 'Public', icon: <Globe className="size-4" />, pub: true },
    { key: 'agency', label: 'Agency', icon: <Building2 className="size-4" />, account: parties.agency },
    { key: 'auditor', label: 'Auditor', icon: <ScanEye className="size-4" />, account: parties.auditor },
    ...(parties.recipient ? [{ key: 'recipient', label: 'Recipient', icon: <HeartHandshake className="size-4" />, account: parties.recipient }] : []),
    ...(account ? [{ key: 'you', label: 'You', icon: <User className="size-4" />, account }] : []),
  ]
  const accts = cols.filter((c) => !c.pub).map((c) => c.account)
  const [res, setRes] = useState<Awaited<ReturnType<typeof checkAccess>>>()
  const [err, setErr] = useState<string>()
  useEffect(() => {
    checkAccess(fields.map((f) => f.handle), accts)
      .then(setRes)
      .catch((e) => setErr(String(e?.message ?? e).split('\n')[0]))
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 16, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        className="max-h-[90dvh] w-full max-w-3xl overflow-auto rounded-3xl border border-line bg-ground p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-on-accent"><ScanSearch className="size-5" /></span>
          <div className="flex-1">
            <h2 className="font-display text-2xl font-bold">{title}</h2>
            <a href={addrUrl(ACL_ADDRESS)} target="_blank" rel="noreferrer" className="cipher text-xs text-muted hover:text-ink">
              live from Zama ACL {short(ACL_ADDRESS, 4)}
            </a>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-panel"><X className="size-4" /></button>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] border-separate border-spacing-y-1.5">
            <thead>
              <tr>
                <th />
                {cols.map((c) => (
                  <th key={c.key} className="px-1 pb-1 text-center text-[11px] font-medium uppercase tracking-wider text-muted">
                    <span className="mx-auto mb-1 flex justify-center text-ink">{c.icon}</span>
                    {c.label}
                    {c.account && <span className="cipher block normal-case tracking-normal">{short(c.account, 3)}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fields.map((f, i) => (
                <tr key={f.label}>
                  <td className="rounded-l-2xl bg-panel px-4 py-3">
                    <div className="font-medium">{f.label}</div>
                    <div className="cipher text-xs text-muted">{f.type} · {f.handle.slice(0, 12)}…</div>
                  </td>
                  {cols.map((c, j) => {
                    const r = res?.[i]
                    const allowed = r ? (c.pub ? r.pub : r.accounts[cols.filter((x) => !x.pub).indexOf(c)]) : undefined
                    return (
                      <td key={c.key} className={cx('bg-panel py-3 text-center', j === cols.length - 1 && 'rounded-r-2xl')}>
                        <AnimatePresence mode="wait">
                          {!r ? (
                            <Loader2 key="l" className="mx-auto size-4 animate-spin text-muted" />
                          ) : !r.initialized ? (
                            <CircleSlash key="n" className="mx-auto size-4 text-muted" aria-label="not set yet" />
                          ) : !c.pub && !c.account ? (
                            <span key="na" className="text-xs text-muted">none</span>
                          ) : (
                            <motion.span key="v" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: (i * cols.length + j) * 0.035, type: 'spring', stiffness: 420, damping: 20 }} className="inline-flex">
                              {allowed ? <Eye className="size-5 text-accent" aria-label="can decrypt" /> : <Lock className="size-5 text-muted/60" aria-label="sealed" />}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {err && <p className="mt-3 text-sm text-warn">{err}</p>}
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><Eye className="size-4 text-accent" />can decrypt</span>
          <span className="inline-flex items-center gap-1.5"><Lock className="size-4" />sealed</span>
          <span className="inline-flex items-center gap-1.5"><CircleSlash className="size-4" />not set yet</span>
        </div>
      </motion.div>
    </motion.div>
  )
}

export function InspectButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold transition hover:border-accent hover:text-accent">
      <ScanSearch className="size-4" /> Who can see
    </button>
  )
}
