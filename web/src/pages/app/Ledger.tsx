import { FileLock2, Fingerprint, Landmark, Layers, Users } from 'lucide-react'
import { ActivityFeed } from '../../components/ActivityFeed'
import { Gate, HouseholdRow, Loader, ProgramHeader } from '../../components/app'
import { ReportBlock } from '../../components/ReportBlock'
import { Card, Chip, CountUp, Empty, Rise, SectionTitle } from '../../components/ui'
import { hiddenProgram, hiddenRound } from '../../lib/hidden'
import { useProtocol } from '../../lib/protocol'

export default function Ledger() {
  const { data, error } = useProtocol()
  const programs = data?.programs.filter((p) => !hiddenProgram(p.id)) ?? []
  const households = data?.households.filter((h) => !hiddenProgram(h.programId)) ?? []
  const rounds = data?.rounds.filter((r) => !hiddenRound(r.id)) ?? []
  const agencies = new Set(programs.map((p) => p.agency.toLowerCase())).size
  const settled = programs.reduce((a, p) => a + p.settled, 0)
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
              { icon: Layers, n: programs.length, k: 'programs' },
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
        ) : programs.length === 0 ? (
          <Card><Empty icon={<Layers className="size-8" />} text="No programs yet" /></Card>
        ) : (
          <div className="grid gap-4">
            {programs.map((p, i) => (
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
      {data && households.length > 0 && (
        <Rise className="mt-10">
          <SectionTitle icon={<Users className="size-4" />} title="Households" hint="Public: status and address. Sealed: everything else." />
          <Card>
            {[...households].reverse().map((h) => (
              <HouseholdRow key={h.id.toString()} h={h} fields={[]} program={data.programs[Number(h.programId)]} />
            ))}
          </Card>
        </Rise>
      )}
      {data && rounds.length > 0 && (
        <Rise className="mt-10">
          <SectionTitle icon={<Fingerprint className="size-4" />} title="Dedup rounds" />
          <div className="grid gap-2 sm:grid-cols-2">
            {rounds.map((r) => (
              <div key={r.id.toString()} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <span className="cipher text-sm text-muted">#{r.id.toString()}</span>
                <span className="flex-1 truncate text-sm font-medium">{r.name}</span>
                <Chip tone="sealed" icon={<FileLock2 className="size-3" />}>{households.filter((h) => data.programs[Number(h.programId)]?.roundId === r.id).length} sealed IDs</Chip>
                <Chip tone={r.open ? 'ok' : 'neutral'}>{r.open ? 'open' : 'closed'}</Chip>
              </div>
            ))}
          </div>
        </Rise>
      )}
    </Gate>
  )
}
