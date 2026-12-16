import { AnimatePresence, motion } from 'framer-motion'
import { Activity as Pulse, BadgeCheck, Building2, ExternalLink, HandCoins, Layers, Lock, Megaphone, ShieldCheck, UserPlus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Address } from 'viem'
import { type Activity, ago, useActivity } from '../lib/activity'
import { fromUnits, short, txUrl } from '../lib/format'
import { MarkPulse } from './Mark'
import { cx } from './ui'

function describe(a: Activity, names: Record<string, string>): { icon: ReactNode; text: ReactNode; sealed?: boolean } {
  const g = a.args as Record<string, never>
  const name = (x: Address) => names[String(x).toLowerCase()] || short(x)
  switch (a.kind) {
    case 'agency':
      return { icon: <Building2 className="size-4" />, text: <><b>{g.name}</b> joined as an agency</> }
    case 'program':
      return { icon: <Layers className="size-4" />, text: <><b>{name(g.agency)}</b> opened <b>{g.name}</b>, cap {fromUnits(g.capPerHousehold)}</> }
    case 'funded':
      return { icon: <HandCoins className="size-4" />, text: <>Donor {short(g.donor)} funded program #{String(g.programId)}</>, sealed: true }
    case 'enrolled':
      return { icon: <UserPlus className="size-4" />, text: <>Household #{String(g.householdId)} enrolled, checked against {String(g.roundIndex)} sealed IDs</>, sealed: true }
    case 'settled':
      return { icon: <ShieldCheck className="size-4" />, text: <>Household #{String(g.householdId)} settled</>, sealed: true }
    case 'published':
      return { icon: <Megaphone className="size-4" />, text: <>Program #{String(g.programId)} totals opened after {String(g.settledHouseholds)} households</> }
    case 'verified': {
      const r = g.report as unknown as { disbursed: bigint; householdsPaid: bigint }
      return { icon: <BadgeCheck className="size-4" />, text: <>Report verified on-chain: <b>{fromUnits(r.disbursed)}</b> disbursed to <b>{String(r.householdsPaid)}</b> households</> }
    }
  }
}

export function ActivityFeed({ names, limit = 14, className }: { names: Record<string, string>; limit?: number; className?: string }) {
  const { items, error } = useActivity(limit)
  return (
    <div className={cx('rounded-3xl border border-line p-5', className)}>
      <div className="mb-3 flex items-center gap-2">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
        </span>
        <h2 className="font-display text-lg font-bold">Live activity</h2>
        <Pulse className="ml-auto size-4 text-muted" />
      </div>
      {!items ? (
        <div className="grid place-items-center py-10"><MarkPulse size={36} /></div>
      ) : (
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {items.map((a, i) => {
              const d = describe(a, names)
              return (
                <motion.li
                  key={`${a.tx}-${a.logIndex}`}
                  layout
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i, 10) * 0.03 }}
                  className="group flex items-start gap-3 border-t border-line py-2.5 first:border-t-0"
                >
                  <span className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg', a.kind === 'verified' ? 'bg-accent text-on-accent' : 'bg-panel text-ink')}>{d.icon}</span>
                  <span className="flex-1 text-sm leading-snug">
                    {d.text}
                    {d.sealed && <Lock className="ml-1.5 inline size-3 text-accent-2" aria-label="amount sealed" />}
                    <span className="block text-xs text-muted">{ago(a.time)}</span>
                  </span>
                  <a href={txUrl(a.tx)} target="_blank" rel="noreferrer" aria-label="View transaction" className="grid size-8 place-items-center rounded-lg text-muted opacity-60 transition hover:bg-panel hover:text-ink group-hover:opacity-100">
                    <ExternalLink className="size-3.5" />
                  </a>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
      {error && <p className="text-sm text-warn">{error}</p>}
    </div>
  )
}
