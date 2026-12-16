import { BadgeCheck, Ban, CircleDollarSign, FileLock2, Fingerprint, Gauge, Megaphone, ShieldCheck, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import type { Hex } from 'viem'
import { handlesFromTx } from '../lib/report'
import { publicDecrypt } from '../lib/fhe'
import { type Program, type ProgramReports, send } from '../lib/protocol'
import { useWallet } from '../lib/wallet'
import { TotalsInspect } from './app'
import { Receipt } from './Receipt'
import { Recheck } from './Recheck'
import { Button, Chip, CountUp, TxLine, useTx } from './ui'

const MIN_COHORT = 5

export function ReportBlock({ p, r, publishTx }: { p: Program; r: ProgramReports; publishTx?: Hex }) {
  const { wallet, account } = useWallet()
  const tx = useTx()
  const [last, setLast] = useState<'publish' | 'verify'>()
  const newly = p.settled - p.settledAtLastReport
  const canPublish = newly >= MIN_COHORT && r.pending.length === 0
  const v = r.verified
  const stats = v
    ? [
        { k: 'Funded', icon: CircleDollarSign, n: Number(v.funded) / 1e6, money: true },
        { k: 'Disbursed', icon: Wallet, n: Number(v.disbursed) / 1e6, money: true },
        { k: 'Paid', icon: Users, n: Number(v.householdsPaid) },
        { k: 'Duplicates', icon: Fingerprint, n: Number(v.duplicatesBlocked) },
        { k: 'Over cap', icon: Gauge, n: Number(v.overCapRejected) },
        { k: 'Underfunded', icon: Ban, n: Number(v.underfundedRejected) },
      ]
    : []
  return (
    <div className="mt-4">
      {v ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {stats.map((s) => (
              <div key={s.k} className="rounded-2xl bg-ground/70 p-3">
                <div className="flex items-center gap-1.5 text-xs text-muted"><s.icon className="size-3.5" />{s.k}</div>
                <div className="mt-1 font-display text-2xl font-bold">
                  <CountUp value={s.n} format={(n) => (s.money ? n.toLocaleString(undefined, { maximumFractionDigits: 0 }) : Math.round(n).toString())} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Chip tone="ok" icon={<BadgeCheck className="size-3" />}>KMS-verified on-chain</Chip>
            <Chip>{v.settledHouseholds} households</Chip>
            <Chip>{new Date(Number(v.verifiedAt) * 1000).toLocaleString()}</Chip>
            <Recheck programId={p.id} report={v} tx={publishTx ? () => handlesFromTx(publishTx) : undefined} />
          </div>
        </>
      ) : (
        <div className="flex items-center gap-2 rounded-2xl bg-ground/70 p-3 text-sm text-muted">
          <FileLock2 className="size-4" /> Totals sealed until {MIN_COHORT} households settle
          <span className="ml-auto cipher">{Math.min(newly, MIN_COHORT)}/{MIN_COHORT}</span>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <TotalsInspect program={p} />
        {canPublish && account && (
          <Button variant="ghost" busy={tx.busy} icon={<Megaphone className="size-4" />}
            onClick={() => tx.run(async (note) => { setLast('publish'); note('Opening the six totals for public decryption'); return send(wallet!, 'lefthand', 'publishReport', [p.id]) })}>
            Publish report
          </Button>
        )}
        {r.pending.length === 6 && account && (
          <Button variant="accent" busy={tx.busy} icon={<ShieldCheck className="size-4" />}
            onClick={() => tx.run(async (note) => {
              setLast('verify')
              note('Asking Zama\'s KMS to decrypt the totals')
              const d = await publicDecrypt(r.pending)
              note('Contract is checking the KMS signatures')
              return send(wallet!, 'lefthand', 'verifyReport', [p.id, d.abiEncodedCleartexts, d.decryptionProof])
            })}>
            Verify &amp; record totals
          </Button>
        )}
      </div>
      <TxLine state={tx.state} done={last === 'verify' ? 'Totals recorded on-chain with a checked proof' : 'Report published. Verify it next.'} />
      {tx.state.status === 'done' && last && <Receipt action={last} />}
    </div>
  )
}
