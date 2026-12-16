import { Building2, CirclePlus, Crown, Fingerprint, Layers, Lock, ToggleLeft, ToggleRight, UserPlus, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { type Address, isAddress, zeroAddress } from 'viem'
import { type DedupResult, DedupViz, readDedup } from '../../components/DedupViz'
import { Receipt } from '../../components/Receipt'
import { Gate, HouseholdRow, Loader, ProgramHeader, ProgramTotals } from '../../components/app'
import { Button, Card, Empty, Field, Rise, SectionTitle, TxLine, inputCls, useTx } from '../../components/ui'
import { lefthandAddress, tokenAddress } from '../../lib/config'
import { encrypt } from '../../lib/fhe'
import { idHash, toUnits } from '../../lib/format'
import { type Program, type Protocol, readIsAgency, send, useProtocol } from '../../lib/protocol'
import { useWallet } from '../../lib/wallet'

function Coordinator({ data }: { data: Protocol }) {
  const { wallet } = useWallet()
  const [round, setRound] = useState('')
  const [agency, setAgency] = useState('')
  const [agencyName, setAgencyName] = useState('')
  const a = useTx()
  const b = useTx()
  const c = useTx()
  return (
    <Card className="mb-6">
      <SectionTitle icon={<Crown className="size-4" />} title="Coordinator" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Field label="New round"><input className={inputCls} placeholder="Flood response, cash, Feb" value={round} onChange={(e) => setRound(e.target.value)} /></Field>
          <Button busy={a.busy} disabled={!round} onClick={() => a.run(() => send(wallet!, 'lefthand', 'createRound', [round]))}>Create round</Button>
          <TxLine state={a.state} />
        </div>
        <div className="flex flex-col gap-2">
          <Field label="Register agency"><input className={inputCls} placeholder="0x…" value={agency} onChange={(e) => setAgency(e.target.value)} /></Field>
          <input className={inputCls} placeholder="Name" value={agencyName} onChange={(e) => setAgencyName(e.target.value)} />
          <Button busy={b.busy} disabled={!isAddress(agency) || !agencyName} onClick={() => b.run(() => send(wallet!, 'lefthand', 'registerAgency', [agency, agencyName]))}>Register</Button>
          <TxLine state={b.state} />
        </div>
        <div className="flex flex-col gap-2">
          <Field label="Self-serve agencies">
            <div className="flex min-h-11 items-center gap-2 text-sm">{data.selfServe ? <ToggleRight className="size-6 text-ok" /> : <ToggleLeft className="size-6 text-muted" />}{data.selfServe ? 'On (testnet demo)' : 'Off'}</div>
          </Field>
          <Button variant="ghost" busy={c.busy} onClick={() => c.run(() => send(wallet!, 'lefthand', 'setSelfServeAgencies', [!data.selfServe]))}>{data.selfServe ? 'Turn off' : 'Turn on'}</Button>
          <TxLine state={c.state} />
        </div>
      </div>
    </Card>
  )
}

function CreateProgram({ data }: { data: Protocol }) {
  const { wallet } = useWallet()
  const openRounds = data.rounds.filter((r) => r.open)
  const [name, setName] = useState('')
  const [roundId, setRoundId] = useState(openRounds[0]?.id.toString() ?? '0')
  const [cap, setCap] = useState('150')
  const [auditor, setAuditor] = useState('')
  const tx = useTx()
  return (
    <Card>
      <SectionTitle icon={<CirclePlus className="size-4" />} title="New program" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className={inputCls} placeholder="Winter cash, District 4" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Dedup round" icon={<Fingerprint className="size-3" />}>
          <select className={inputCls} value={roundId} onChange={(e) => setRoundId(e.target.value)}>
            {openRounds.map((r) => <option key={r.id.toString()} value={r.id.toString()}>#{r.id.toString()} {r.name}</option>)}
          </select>
        </Field>
        <Field label="Cap per household (public)"><input className={inputCls} inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} /></Field>
        <Field label="Auditor (optional)"><input className={inputCls} placeholder="0x…" value={auditor} onChange={(e) => setAuditor(e.target.value)} /></Field>
      </div>
      <Button className="mt-4" busy={tx.busy} disabled={!name || !openRounds.length || (auditor !== '' && !isAddress(auditor))}
        onClick={() => tx.run(() => send(wallet!, 'lefthand', 'createProgram', [name, tokenAddress, BigInt(roundId), toUnits(cap), auditor ? auditor : zeroAddress]))}>
        Create program
      </Button>
      <TxLine state={tx.state} done="Program created" />
      {tx.state.status === 'done' && <Receipt action="createProgram" />}
    </Card>
  )
}

function Enroll({ program }: { program: Program }) {
  const { wallet, account } = useWallet()
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('120')
  const [identity, setIdentity] = useState('')
  const tx = useTx()
  const [dedup, setDedup] = useState<DedupResult>()
  const preview = useMemo(() => (identity.trim() ? `0x${idHash(identity).toString(16).padStart(32, '0').slice(0, 10)}…` : ''), [identity])
  return (
    <div className="mt-5 rounded-2xl border border-line p-4">
      <div className="mb-3 flex items-center gap-2"><UserPlus className="size-4" /><h4 className="font-display font-bold">Enroll household</h4></div>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Recipient wallet">
          <div className="flex gap-2">
            <input className={inputCls} placeholder="0x… fresh address" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            <Button variant="ghost" type="button" onClick={() => setRecipient(account!)}>Me</Button>
          </div>
        </Field>
        <Field label="Entitlement, sealed" icon={<Lock className="size-3" />}><input className={inputCls} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Identity, hashed + sealed" icon={<Fingerprint className="size-3" />}>
          <input className={inputCls} placeholder="ID number or registry key" value={identity} onChange={(e) => setIdentity(e.target.value)} />
        </Field>
      </div>
      {preview && <p className="cipher mt-2 text-xs text-muted">id hash {preview} · encrypted before it leaves</p>}
      <Button className="mt-4" variant="accent" busy={tx.busy} disabled={!isAddress(recipient) || !identity.trim() || !amount}
        onClick={() => tx.run(async (note) => {
          note('Encrypting entitlement and ID in this browser')
          const enc = await encrypt(lefthandAddress!, account!, [
            { type: 'euint64', value: toUnits(amount) },
            { type: 'euint128', value: idHash(identity) },
          ])
          note('Enrolling. The contract compares the sealed ID with every earlier one')
          setDedup(undefined)
          const h = await send(wallet!, 'lefthand', 'enroll', [program.id, recipient as Address, enc.handles[0], enc.handles[1], enc.inputProof])
          setIdentity('')
          setDedup(await readDedup(h))
          return h
        })}>
        Enroll
      </Button>
      <TxLine state={tx.state} done="Enrolled and settled. Open the payout with the recipient wallet." />
      {dedup && <DedupViz r={dedup} />}
      {tx.state.status === 'done' && <Receipt action="enroll" />}
    </div>
  )
}

function Join({ selfServe }: { selfServe: boolean }) {
  const { wallet } = useWallet()
  const [name, setName] = useState('')
  const tx = useTx()
  if (!selfServe) return <Card><Empty icon={<Building2 className="size-8" />} text="Ask the coordinator to register you" /></Card>
  return (
    <Card className="mx-auto max-w-md">
      <SectionTitle icon={<Building2 className="size-4" />} title="Join as an agency" hint="Testnet demo access" />
      <Field label="Agency name"><input className={inputCls} placeholder="Relief org" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Button className="mt-4 w-full" busy={tx.busy} disabled={!name} onClick={() => tx.run(() => send(wallet!, 'lefthand', 'joinAsAgency', [name]))}>Join</Button>
      <TxLine state={tx.state} done="You are an agency" />
    </Card>
  )
}

export default function Agency() {
  const { account } = useWallet()
  const { data } = useProtocol()
  const [isAgency, setIsAgency] = useState<boolean>()
  useEffect(() => {
    if (account && lefthandAddress) readIsAgency(account).then(setIsAgency)
  }, [account, data])
  const me = account?.toLowerCase()
  const mine = data?.programs.filter((p) => p.agency.toLowerCase() === me) ?? []
  return (
    <Gate>
      <Rise>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Agency</h1>
        <p className="mt-1 text-muted">Enroll without exposing your list. Duplicates are caught across agencies, blind.</p>
      </Rise>
      <div className="mt-6">
        {!data || isAgency === undefined ? <Loader /> : (
          <>
            {data.coordinator?.toLowerCase() === me && <Coordinator data={data} />}
            {!isAgency ? <Join selfServe={data.selfServe} /> : (
              <div className="grid gap-6">
                <CreateProgram data={data} />
                {mine.length === 0 ? <Card><Empty icon={<Layers className="size-8" />} text="No programs yet" /></Card> : mine.map((p) => (
                  <Card key={p.id.toString()}>
                    <ProgramHeader p={p} agencyName={data.agencyNames[p.agency.toLowerCase()]} />
                    <div className="mt-4"><ProgramTotals program={p} /></div>
                    <Enroll program={p} />
                    <div className="mt-5">
                      <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><Users className="size-4" />Households</div>
                      {data.households.filter((h) => h.programId === p.id).reverse().map((h) => (
                        <HouseholdRow key={h.id.toString()} h={h} fields={['entitlement', 'duplicate', 'payout']} program={p} />
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Gate>
  )
}
