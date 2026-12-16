import { HeartHandshake } from 'lucide-react'
import { Gate, HouseholdRow, Loader } from '../../components/app'
import { Card, Empty, Rise } from '../../components/ui'
import { useProtocol } from '../../lib/protocol'
import { useWallet } from '../../lib/wallet'
import { BalanceCard } from './Donor'

export default function Recipient() {
  const { account } = useWallet()
  const { data } = useProtocol()
  const me = account?.toLowerCase()
  const mine = data?.households.filter((h) => h.recipient.toLowerCase() === me) ?? []
  return (
    <Gate>
      <Rise>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Receive</h1>
        <p className="mt-1 text-muted">Only you can open what you were given.</p>
      </Rise>
      <div className="mt-6"><BalanceCard /></div>
      <Card className="mt-6">
        {!data ? <Loader /> : mine.length === 0 ? (
          <Empty icon={<HeartHandshake className="size-8" />} text="Nothing addressed to this wallet" />
        ) : mine.map((h) => {
          const p = data.programs[Number(h.programId)]
          return (
            <div key={h.id.toString()}>
              <div className="pt-3 text-sm font-semibold">{p?.name}</div>
              <HouseholdRow h={h} fields={['payout']} program={p} />
            </div>
          )
        })}
      </Card>
    </Gate>
  )
}
