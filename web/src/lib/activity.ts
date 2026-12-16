import { useEffect, useState } from 'react'
import { type Address, type Hex, parseAbiItem } from 'viem'
import deployment from '../deployment.json'
import { lefthandAddress } from './config'
import { hiddenActivity } from './hidden'
import { publicClient } from './wallet'

const events = [
  parseAbiItem('event AgencyRegistered(address indexed agency, string name)'),
  parseAbiItem('event ProgramCreated(uint256 indexed programId, address indexed agency, uint256 indexed roundId, address token, uint64 capPerHousehold, address auditor, string name)'),
  parseAbiItem('event Funded(uint256 indexed programId, address indexed donor)'),
  parseAbiItem('event Enrolled(uint256 indexed programId, uint256 indexed householdId, address indexed recipient, uint32 roundIndex)'),
  parseAbiItem('event Settled(uint256 indexed householdId, uint256 indexed programId)'),
  parseAbiItem('event ReportPublished(uint256 indexed programId, bytes32[] handles, uint32 settledHouseholds)'),
  parseAbiItem('event ReportVerified(uint256 indexed programId, (uint64 funded, uint64 disbursed, uint64 householdsPaid, uint64 duplicatesBlocked, uint64 overCapRejected, uint64 underfundedRejected, uint32 settledHouseholds, uint64 verifiedAt) report)'),
] as const

export type Activity = {
  kind: 'agency' | 'program' | 'funded' | 'enrolled' | 'settled' | 'published' | 'verified'
  block: bigint
  tx: Hex
  logIndex: number
  args: Record<string, unknown>
  time?: number
}

const KIND: Record<string, Activity['kind']> = {
  AgencyRegistered: 'agency',
  ProgramCreated: 'program',
  Funded: 'funded',
  Enrolled: 'enrolled',
  Settled: 'settled',
  ReportPublished: 'published',
  ReportVerified: 'verified',
}

// The public RPC caps eth_getLogs at 10k blocks, so history is read newest-first in windows.
const WINDOW = 9_999n
const MAX_WINDOWS = 24

async function load(limit: number): Promise<Activity[]> {
  const latest = await publicClient.getBlockNumber()
  const floor = BigInt((deployment as { deployBlock?: number }).deployBlock ?? 0)
  const out: Activity[] = []
  let to = latest
  for (let w = 0; w < MAX_WINDOWS && to >= floor && out.length < limit; w += 4) {
    const ranges: [bigint, bigint][] = []
    for (let k = 0; k < 4 && to >= floor; k++) {
      const from = to - WINDOW > floor ? to - WINDOW : floor
      ranges.push([from, to])
      to = from - 1n
    }
    const batches = await Promise.all(
      ranges.map(([fromBlock, toBlock]) => publicClient.getLogs({ address: lefthandAddress as Address, events, fromBlock, toBlock })),
    )
    for (const logs of batches)
      for (const l of logs)
        if (!hiddenActivity(l.args as Record<string, unknown>)) out.push({ kind: KIND[l.eventName], block: l.blockNumber, tx: l.transactionHash, logIndex: l.logIndex, args: l.args as Record<string, unknown> })
  }
  out.sort((a, b) => (a.block === b.block ? b.logIndex - a.logIndex : a.block > b.block ? -1 : 1))
  const top = out.slice(0, limit)
  const blocks = [...new Set(top.map((a) => a.block))]
  const stamps = await Promise.all(blocks.map((n) => publicClient.getBlock({ blockNumber: n }).then((b) => [n, Number(b.timestamp)] as const)))
  const t = new Map(stamps)
  return top.map((a) => ({ ...a, time: t.get(a.block) }))
}

export function useActivity(limit = 14) {
  const [items, setItems] = useState<Activity[]>()
  const [error, setError] = useState<string>()
  useEffect(() => {
    if (!lefthandAddress) return
    let alive = true
    const run = () =>
      load(limit)
        .then((x) => alive && (setItems(x), setError(undefined)))
        .catch((e) => alive && setError(String(e?.shortMessage ?? e?.message ?? e).split('\n')[0]))
    run()
    const t = setInterval(run, 20000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [limit])
  return { items, error }
}

export function ago(ts?: number) {
  if (!ts) return ''
  const s = Math.max(0, Math.floor(Date.now() / 1000) - ts)
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}
