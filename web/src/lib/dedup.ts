import { type Log, parseEventLogs } from 'viem'
import { lefthandAbi } from './abi'

export type DedupResult = { householdId: bigint; checked: number; total: number; settled: boolean }

/** What an enroll transaction did, from its own events. */
export function dedupFromLogs(logs: Log[]): DedupResult | undefined {
  const parsed = parseEventLogs({ abi: lefthandAbi, logs })
  const enrolled = parsed.find((l) => l.eventName === 'Enrolled')
  if (!enrolled) return undefined
  const { householdId, roundIndex } = enrolled.args as { householdId: bigint; roundIndex: number }
  const progress = parsed.find((l) => l.eventName === 'DedupProgress')
  const checked = progress ? (progress.args as { checked: number }).checked : roundIndex
  return { householdId, checked, total: roundIndex, settled: parsed.some((l) => l.eventName === 'Settled') }
}
