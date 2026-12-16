import { motion, useReducedMotion } from 'framer-motion'
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react'
import { type Hex, parseEventLogs } from 'viem'
import { lefthandAbi } from '../lib/abi'
import { publicClient } from '../lib/wallet'

export type DedupResult = { householdId: bigint; checked: number; total: number; settled: boolean }

/** Reads what an enroll transaction actually did from its own events. */
export async function readDedup(hash: Hex): Promise<DedupResult | undefined> {
  const r = await publicClient.getTransactionReceipt({ hash })
  const logs = parseEventLogs({ abi: lefthandAbi, logs: r.logs })
  const enrolled = logs.find((l) => l.eventName === 'Enrolled') as { args: { householdId: bigint; roundIndex: number } } | undefined
  if (!enrolled) return undefined
  const prog = logs.find((l) => l.eventName === 'DedupProgress') as { args: { checked: number; total: number } } | undefined
  const settled = logs.some((l) => l.eventName === 'Settled')
  const total = enrolled.args.roundIndex
  return { householdId: enrolled.args.householdId, checked: prog ? prog.args.checked : total, total, settled }
}

/** Each cell is one encrypted equality test against an earlier sealed ID in the round. */
export function DedupViz({ r }: { r: DedupResult }) {
  const reduce = useReducedMotion()
  const shown = Math.min(r.total, 48)
  const step = reduce ? 0 : Math.min(0.06, 1.6 / Math.max(shown, 1))
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-ink p-4 text-ground">
      <div className="flex items-center gap-2 text-sm">
        <Fingerprint className="size-4 text-accent" />
        <span className="font-semibold">Household #{r.householdId.toString()}</span>
        <span className="opacity-70">· {r.checked} encrypted comparisons</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {r.total === 0 && <span className="text-xs opacity-70">First ID in this round, nothing to compare.</span>}
        {Array.from({ length: shown }).map((_, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0.15, scale: 0.6 }}
            animate={{ opacity: i < r.checked ? 1 : 0.25, scale: 1 }}
            transition={{ delay: i * step, duration: 0.2 }}
            className="grid size-6 place-items-center rounded-md bg-ground/10"
          >
            <Lock className="size-3 text-accent" />
          </motion.span>
        ))}
        {r.total > shown && <span className="self-center text-xs opacity-70">+{r.total - shown}</span>}
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: shown * step + 0.2 }} className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        {r.settled ? (
          <>
            <ShieldCheck className="size-4 text-accent" />
            <span>Settled. Duplicate or not, payout or zero: sealed. Reveal it below.</span>
          </>
        ) : (
          <span className="text-accent-2">Checked {r.checked}/{r.total}. Continue the check on the household row.</span>
        )}
      </motion.div>
    </motion.div>
  )
}
