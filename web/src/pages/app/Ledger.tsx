import { BadgeCheck, Ban, CircleDollarSign, FileLock2, Fingerprint, Gauge, Landmark, Layers, Megaphone, ShieldCheck, Users, Wallet } from 'lucide-react'
import { ActivityFeed } from '../../components/ActivityFeed'
import { Gate, HouseholdRow, Loader, ProgramHeader, TotalsInspect } from '../../components/app'
import { Button, Card, Chip, CountUp, Empty, Rise, SectionTitle, TxLine, useTx } from '../../components/ui'
import { publicDecrypt } from '../../lib/fhe'
import { type Program, type ProgramReports, send, useProtocol } from '../../lib/protocol'
import { useWallet } from '../../lib/wallet'

const MIN_COHORT = 5

function ReportBlock({ p, r }: { p: Program; r: ProgramReports }) {
  const { wallet, account } = useWallet()
  const tx = useTx()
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
            onClick={() => tx.run(async (note) => { note('Opening totals for public decryption'); return send(wallet!, 'lefthand', 'publishReport', [p.id]) })}>
            Publish report
          </Button>
        )}
        {r.pending.length === 6 && account && (
          <Button variant="accent" busy={tx.busy} icon={<ShieldCheck className="size-4" />}
            onClick={() => tx.run(async (note) => {
              note('Asking the KMS to decrypt')
              const d = await publicDecrypt(r.pending)
              note('Verifying signatures on-chain')
              return send(wallet!, 'lefthand', 'verifyReport', [p.id, d.abiEncodedCleartexts, d.decryptionProof])
            })}>
            Verify &amp; record totals
          </Button>
        )}
      </div>
      <TxLine state={tx.state} />
    </div>
  )
}

export default function Ledger() {
  const { data, error } = useProtocol()
  const agencies = data ? new Set(data.programs.map((p) => p.agency.toLowerCase())).size : 0
  const settled = data?.programs.reduce((a, p) => a + p.settled, 0) ?? 0
  return (
    <Gate need="none">
      <Rise>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight">Public ledger</h1>
            <p className="mt-1 text-muted">Rules in the clear. Amounts sealed. Totals proven.</p>
          </div>
          <div className="flex gap-2">
            {[
              { icon: Layers, n: data?.programs.length ?? 0, k: 'programs' },
              { icon: Landmark, n: agencies, k: 'agencies' },
              { icon: Users, n: settled, k: 'settled' },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl border border-line px-4 py-2.5">
                <div className="flex items-center gap-1.5 text-xs text-muted"><s.icon className="size-3.5" />{s.k}</div>
                <div className="font-display text-2xl font-bold"><CountUp value={s.n} /></div>
              </div>
            ))}
          </div>
        </div>
      </Rise>
      {error && <p className="mb-4 text-sm text-warn">{error}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {!data ? (
          <Loader />
        ) : data.programs.length === 0 ? (
          <Card><Empty icon={<Layers className="size-8" />} text="No programs yet" /></Card>
        ) : (
          <div className="grid gap-4">
            {data.programs.map((p, i) => (
              <Rise key={p.id.toString()} delay={i * 0.05}>
                <Card>
                  <ProgramHeader p={p} agencyName={data.agencyNames[p.agency.toLowerCase()]} />
                  <ReportBlock p={p} r={data.reports[p.id.toString()]} />
                </Card>
              </Rise>
            ))}
          </div>
        )}
        <Rise delay={0.1}>
          <ActivityFeed names={data?.agencyNames ?? {}} />
        </Rise>
      </div>
      {data && data.households.length > 0 && (
        <Rise className="mt-10">
          <SectionTitle icon={<Users className="size-4" />} title="Households" hint="Public: status and address. Sealed: everything else." />
          <Card>
            {[...data.households].reverse().map((h) => (
              <HouseholdRow key={h.id.toString()} h={h} fields={[]} program={data.programs[Number(h.programId)]} />
            ))}
          </Card>
        </Rise>
      )}
      {data && data.rounds.length > 0 && (
        <Rise className="mt-10">
          <SectionTitle icon={<Fingerprint className="size-4" />} title="Dedup rounds" />
          <div className="grid gap-2 sm:grid-cols-2">
            {data.rounds.map((r) => (
              <div key={r.id.toString()} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <span className="cipher text-sm text-muted">#{r.id.toString()}</span>
                <span className="flex-1 truncate text-sm font-medium">{r.name}</span>
                <Chip tone="sealed" icon={<FileLock2 className="size-3" />}>{r.identifiers.toString()} sealed IDs</Chip>
                <Chip tone={r.open ? 'ok' : 'neutral'}>{r.open ? 'open' : 'closed'}</Chip>
              </div>
            ))}
          </div>
        </Rise>
      )}
    </Gate>
  )
}
