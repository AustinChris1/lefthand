import { AnimatePresence, motion } from 'framer-motion'
import { Ban, CircleDollarSign, Copy, Eye, Fingerprint, Gauge, Hourglass, Plug, ShieldCheck, ShieldX, Users, Wallet } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { Address, Hex } from 'viem'
import { lefthandAbi } from '../lib/abi'
import { isDeployed, lefthandAddress } from '../lib/config'
import { userDecrypt } from '../lib/fhe'
import { addrUrl, errMsg, fromUnits, short } from '../lib/format'
import { type Household, type Program, send, statusLabel } from '../lib/protocol'
import { publicClient, useWallet } from '../lib/wallet'
import { InspectButton, Inspector } from './Inspector'
import { MarkPulse } from './Mark'
import { Button, Chip, Sealed, cx } from './ui'

export function Gate({ children, need = 'wallet' }: { children: ReactNode; need?: 'wallet' | 'none' }) {
  const { account, connect, wrongChain, switchChain } = useWallet()
  if (!isDeployed)
    return <Prompt icon={<Plug className="size-7" />} title="Awaiting deployment" />
  if (need === 'none') return <>{children}</>
  if (!account)
    return (
      <Prompt icon={<Wallet className="size-7" />} title="Connect a wallet">
        <Button onClick={connect} icon={<Wallet className="size-4" />}>Connect</Button>
      </Prompt>
    )
  if (wrongChain)
    return (
      <Prompt icon={<Plug className="size-7" />} title="Wrong network">
        <Button variant="accent" onClick={switchChain}>Switch to BSC testnet</Button>
      </Prompt>
    )
  return <>{children}</>
}

export function Prompt({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto flex max-w-sm flex-col items-center gap-4 py-20 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-panel">{icon}</div>
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </motion.div>
  )
}

export function Loader() {
  return (
    <div className="grid place-items-center py-16">
      <MarkPulse size={44} />
    </div>
  )
}

export function Ring({ value, total, size = 44 }: { value: number; total: number; size?: number }) {
  const r = 18
  const c = 2 * Math.PI * r
  const pct = total ? Math.min(1, value / total) : 0
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-label={`${value} of ${total}`} role="img">
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--line)" strokeWidth="5" />
      <motion.circle
        cx="22" cy="22" r={r} fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} transform="rotate(-90 22 22)"
      />
      <text x="22" y="26" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fontFamily="IBM Plex Mono">{value}</text>
    </svg>
  )
}

export function Addr({ a, label }: { a: Address; label?: string }) {
  return (
    <a href={addrUrl(a)} target="_blank" rel="noreferrer" className="cipher text-xs text-muted hover:text-ink">
      {label ?? short(a)}
    </a>
  )
}

export function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" aria-label="Copy" className="grid size-8 place-items-center rounded-lg hover:bg-panel-2" onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200) }}>
      {ok ? <ShieldCheck className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
    </button>
  )
}

const TOTAL_LABELS = [
  { k: 'Funded', icon: CircleDollarSign, money: true },
  { k: 'Disbursed', icon: Wallet, money: true },
  { k: 'Paid', icon: Users },
  { k: 'Duplicates', icon: Fingerprint },
  { k: 'Over cap', icon: Gauge },
  { k: 'Underfunded', icon: Ban },
] as const

/** The six encrypted program totals, revealable by the agency and auditor through the ACL. */
export function ProgramTotals({ program }: { program: Program }) {
  const { wallet } = useWallet()
  const [handles, setHandles] = useState<Hex[]>()
  const [values, setValues] = useState<(bigint | boolean | undefined)[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  async function reveal() {
    if (!wallet) return
    setBusy(true)
    setErr(undefined)
    try {
      const h = (await publicClient.readContract({ address: lefthandAddress!, abi: lefthandAbi, functionName: 'getProgramTotals', args: [program.id] })) as unknown as Hex[]
      setHandles([...h])
      setValues(await userDecrypt(wallet, lefthandAddress!, [...h]))
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TOTAL_LABELS.map((t, i) => (
          <div key={t.k} className="rounded-2xl bg-ground/70 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted"><t.icon className="size-3.5" />{t.k}</div>
            <div className="mt-1 text-lg">
              <Sealed handle={handles?.[i]} value={values[i]} format={'money' in t ? fromUnits : (v) => v.toString()} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button variant="ghost" busy={busy} icon={<Eye className="size-4" />} onClick={reveal}>Reveal totals</Button>
        <TotalsInspect program={program} />
        {err && <span className="text-sm text-warn">{err}</span>}
      </div>
    </div>
  )
}

export function StatusChip({ h }: { h: Household }) {
  if (h.status === 1) return <Chip tone="warn" icon={<Hourglass className="size-3" />}>Checking {h.checked}/{h.roundIndex}</Chip>
  if (h.status === 2) return <Chip tone="ok" icon={<ShieldCheck className="size-3" />}>{statusLabel[2]}</Chip>
  return <Chip>{statusLabel[h.status] ?? '?'}</Chip>
}

/** One household with in-place reveal of the fields the viewer's ACL allows. */
export function HouseholdRow({ h, fields, program }: { h: Household; fields: ('entitlement' | 'duplicate' | 'payout')[]; program?: Program }) {
  const { wallet } = useWallet()
  const [inspect, setInspect] = useState(false)
  const [vals, setVals] = useState<Record<string, bigint | boolean | undefined>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  async function reveal() {
    if (!wallet) return
    setBusy(true)
    setErr(undefined)
    try {
      // Duplicate flag and payout are shared with the agency and auditor only once the household settles.
      const avail = h.status === 2 ? fields : fields.filter((f) => f === 'entitlement')
      if (avail.length === 0) return
      const out = await userDecrypt(wallet, lefthandAddress!, avail.map((f) => h[f]))
      setVals(Object.fromEntries(avail.map((f, i) => [f, out[i]])))
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  async function advance() {
    if (!wallet) return
    setBusy(true)
    try {
      await send(wallet, 'lefthand', 'continueCheck', [h.id, 48])
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  const settled = h.status === 2
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line py-3 first:border-t-0">
      <span className="cipher w-12 text-sm text-muted">#{h.id.toString()}</span>
      <StatusChip h={h} />
      <Addr a={h.recipient} />
      <div className="flex flex-wrap items-center gap-4 text-sm">
        {fields.map((f) => (
          <span key={f} className="inline-flex items-center gap-1.5">
            <span className="text-xs text-muted">{f === 'entitlement' ? 'Entitled' : f === 'duplicate' ? 'Duplicate' : 'Paid'}</span>
            {f === 'duplicate' && vals[f] === true ? (
              <Chip tone="accent" icon={<ShieldX className="size-3" />}>blocked</Chip>
            ) : (
              <Sealed handle={settled || f === 'entitlement' ? h[f] : undefined} value={vals[f]} format={fromUnits} />
            )}
          </span>
        ))}
      </div>
      <div className={cx('ml-auto flex items-center gap-2')}>
        {h.status === 1 && <Button variant="ghost" busy={busy} onClick={advance}>Continue check</Button>}
        <InspectButton onClick={() => setInspect(true)} />
        {fields.length > 0 && <Button variant="ghost" busy={busy} icon={<Eye className="size-4" />} onClick={reveal} aria-label="Reveal">Reveal</Button>}
      </div>
      {err && <span className="w-full text-sm text-warn">{err}</span>}
      {Object.keys(vals).length > 0 && (
        <span className="flex w-full items-center gap-1.5 text-xs text-muted"><Eye className="size-3 text-accent" />Opened for this wallet only. Still sealed on-chain.</span>
      )}
      <AnimatePresence>
        {inspect && (
          <Inspector
            title={`Household #${h.id.toString()}`}
            fields={[
              { label: 'Entitlement', type: 'euint64', handle: h.entitlement },
              { label: 'Duplicate flag', type: 'ebool', handle: h.duplicate },
              { label: 'Payout', type: 'euint64', handle: h.payout },
            ]}
            parties={{ agency: program?.agency, auditor: program && !/^0x0+$/.test(program.auditor) ? program.auditor : undefined, recipient: h.recipient }}
            onClose={() => setInspect(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

export function ProgramHeader({ p, agencyName }: { p: Program; agencyName?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Ring value={p.settled} total={Math.max(p.enrolled, 1)} />
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display text-lg font-bold">{p.name}</h3>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{agencyName || short(p.agency)}</span>
          <span>·</span>
          <span>cap {fromUnits(p.cap)} ltUSD</span>
          <span>·</span>
          <span>{p.enrolled} enrolled</span>
        </div>
      </div>
      <Chip icon={<span className="cipher">#</span>}>{p.id.toString()}</Chip>
    </div>
  )
}

/** Opens the live ACL inspector for a program's six encrypted totals. */
export function TotalsInspect({ program }: { program: Program }) {
  const [open, setOpen] = useState(false)
  const [handles, setHandles] = useState<Hex[]>()
  async function go() {
    const h = (await publicClient.readContract({ address: lefthandAddress!, abi: lefthandAbi, functionName: 'getProgramTotals', args: [program.id] })) as unknown as Hex[]
    setHandles([...h])
    setOpen(true)
  }
  return (
    <>
      <InspectButton onClick={go} />
      <AnimatePresence>
        {open && handles && (
          <Inspector
            title={`${program.name}: totals`}
            fields={TOTAL_LABELS.map((t, i) => ({ label: t.k, type: 'euint64', handle: handles[i] }))}
            parties={{ agency: program.agency, auditor: /^0x0+$/.test(program.auditor) ? undefined : program.auditor }}
            onClose={() => setOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
