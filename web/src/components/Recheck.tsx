import { BadgeCheck, RefreshCcw, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import type { Hex } from 'viem'
import { errMsg } from '../lib/format'
import type { Report } from '../lib/protocol'
import { latestPublishedHandles, recheck } from '../lib/report'
import { Button, Chip } from './ui'

/** Re-decrypts the published handles through Zama's KMS and compares them to the stored report. */
export function Recheck({ programId, report, tx }: { programId: bigint; report: Report; tx?: () => Promise<Hex[]> }) {
  const [state, setState] = useState<'idle' | 'busy' | 'match' | 'mismatch' | 'error'>('idle')
  const [err, setErr] = useState<string>()
  async function go() {
    setState('busy')
    try {
      const handles = tx ? await tx() : await latestPublishedHandles(programId)
      const r = await recheck(handles, report)
      setState(r.match ? 'match' : 'mismatch')
    } catch (e) {
      setErr(errMsg(e))
      setState('error')
    }
  }
  if (state === 'match') return <Chip tone="ok" icon={<BadgeCheck className="size-3" />}>Re-checked with Zama: matches</Chip>
  if (state === 'mismatch') return <Chip tone="warn" icon={<TriangleAlert className="size-3" />}>A newer report is pending</Chip>
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button variant="ghost" busy={state === 'busy'} icon={<RefreshCcw className="size-4" />} onClick={go}>Re-check yourself</Button>
      {state === 'error' && <span className="text-sm text-warn">{err}</span>}
    </span>
  )
}
