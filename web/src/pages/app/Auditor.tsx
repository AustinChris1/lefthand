import { ScanEye, Users } from 'lucide-react'
import { Gate, HouseholdRow, Loader, ProgramHeader, ProgramTotals } from '../../components/app'
import { Card, Empty, Rise } from '../../components/ui'
import { useProtocol } from '../../lib/protocol'
import { useWallet } from '../../lib/wallet'

export default function Auditor() {
  const { account } = useWallet()
  const { data } = useProtocol()
  const me = account?.toLowerCase()
  const mine = data?.programs.filter((p) => p.auditor.toLowerCase() === me) ?? []
  return (
    <Gate>
      <Rise>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Audit</h1>
        <p className="mt-1 text-muted">Scoped keys: only the programs that named you.</p>
      </Rise>
      <div className="mt-6 grid gap-6">
        {!data ? <Loader /> : mine.length === 0 ? (
          <Card><Empty icon={<ScanEye className="size-8" />} text="No programs name this wallet" /></Card>
        ) : mine.map((p, i) => (
          <Rise key={p.id.toString()} delay={i * 0.05}>
            <Card>
              <ProgramHeader p={p} agencyName={data.agencyNames[p.agency.toLowerCase()]} />
              <div className="mt-4"><ProgramTotals program={p} /></div>
              <div className="mt-5">
                <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><Users className="size-4" />Households</div>
                {data.households.filter((h) => h.programId === p.id).reverse().map((h) => (
                  <HouseholdRow key={h.id.toString()} h={h} fields={['entitlement', 'duplicate', 'payout']} program={p} />
                ))}
              </div>
            </Card>
          </Rise>
        ))}
      </div>
    </Gate>
  )
}
