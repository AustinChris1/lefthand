import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, Check, Droplets, Equal, ExternalLink, Eye, Fingerprint, HandCoins, KeyRound, PlayCircle, Send, UserPlus, Wallet } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { type Address, type Hex, zeroAddress } from 'viem'
import { AclStrip } from '../../components/AclStrip'
import { type DedupResult, DedupViz, readDedup } from '../../components/DedupViz'
import { Receipt } from '../../components/Receipt'
import { ReportBlock } from '../../components/ReportBlock'
import { TechDetails } from '../../components/TechDetails'
import { HouseholdRow, Loader, ProgramHeader } from '../../components/app'
import { Button, Card, Chip, Field, Rise, TxLine, cx, inputCls, useTx } from '../../components/ui'
import { lefthandAbi, tokenAbi } from '../../lib/abi'
import { lefthandAddress, tokenAddress } from '../../lib/config'
import { encrypt } from '../../lib/fhe'
import { idHash, short, toUnits, txUrl } from '../../lib/format'
import { type Program, type Protocol, readIsAgency, send, useProtocol } from '../../lib/protocol'
import { LIVE, STEPS, type StepKey, TECH } from '../../lib/tour'
import { publicClient, useWallet } from '../../lib/wallet'
import { BalanceCard } from './Donor'

const ICONS: Record<StepKey, typeof HandCoins> = { fund: HandCoins, enroll: UserPlus, duplicate: Fingerprint, reveal: Eye, report: BadgeCheck }
const nonZero = (a?: Address) => (a && a !== zeroAddress ? a : undefined)
const hashPreview = (id: string) => `0x${idHash(id).toString(16).padStart(32, '0').slice(0, 8)}…`

function TxLink({ hash, label = 'View transaction' }: { hash: Hex; label?: string }) {
  return (
    <a href={txUrl(hash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
      {label} <ExternalLink className="size-3.5" />
    </a>
  )
}

function useDedup(hash?: Hex) {
  const [r, setR] = useState<DedupResult>()
  useEffect(() => {
    if (hash) readDedup(hash).then(setR)
  }, [hash])
  return r
}

/* Replay: the live run on BSC testnet, read from chain. */

function ReplayFund({ data }: { data: Protocol }) {
  const p = data.programs[Number(LIVE.fund.programId)]
  const [funded, setFunded] = useState<Hex>()
  useEffect(() => {
    publicClient.readContract({ address: lefthandAddress!, abi: lefthandAbi, functionName: 'getProgramTotals', args: [p.id] }).then((t) => setFunded((t as unknown as Hex[])[0]))
  }, [p.id])
  return (
    <div className="grid gap-4">
      <ProgramHeader p={p} agencyName={data.agencyNames[p.agency.toLowerCase()]} />
      <AclStrip label="Money in the pool" handle={funded} parties={{ agency: p.agency, auditor: nonZero(p.auditor) }} />
      <TxLink hash={LIVE.fund.tx} label="The donor's sealed transfer" />
      <Receipt action="fund" />
    </div>
  )
}

function ReplayEnroll({ data }: { data: Protocol }) {
  const r = useDedup(LIVE.enroll.tx)
  const h = data.households[Number(LIVE.enroll.householdId)]
  const p = data.programs[Number(h.programId)]
  return (
    <div className="grid gap-4">
      {r ? <DedupViz r={r} /> : <Loader />}
      <Card className="!p-3"><HouseholdRow h={h} fields={[]} program={p} /></Card>
      <TxLink hash={LIVE.enroll.tx} />
      <Receipt action="enroll" />
    </div>
  )
}

function ReplayDuplicate({ data }: { data: Protocol }) {
  const r = useDedup(LIVE.duplicate.tx)
  const dup = data.households[Number(LIVE.duplicate.householdId)]
  const orig = data.households[Number(LIVE.duplicate.matches)]
  const pDup = data.programs[Number(dup.programId)]
  const pOrig = data.programs[Number(orig.programId)]
  const name = (p: Program) => data.agencyNames[p.agency.toLowerCase()] || short(p.agency)
  const side = (who: string, typed: string, hh: bigint) => (
    <div className="rounded-2xl border border-line bg-ground p-4">
      <div className="flex items-center gap-2 text-sm font-semibold"><Building2 className="size-4" />{who}</div>
      <div className="mt-2 text-xs text-muted">typed in the browser</div>
      <div className="cipher mt-0.5 whitespace-pre rounded-lg bg-panel px-2 py-1 text-sm">"{typed}"</div>
      <div className="mt-2 text-xs text-muted">hash, sent only encrypted</div>
      <div className="cipher text-sm">{hashPreview(typed)}</div>
      <div className="mt-2 text-xs text-muted">household #{hh.toString()}</div>
    </div>
  )
  return (
    <div className="grid gap-4">
      <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        {side(name(pOrig), LIVE.duplicate.original, orig.id)}
        <span className="mx-auto grid size-10 place-items-center rounded-full bg-accent text-on-accent"><Equal className="size-5" /></span>
        {side(name(pDup), LIVE.duplicate.typed, dup.id)}
      </div>
      {r ? <DedupViz r={r} /> : <Loader />}
      <AclStrip label="Duplicate flag" handle={dup.duplicate} parties={{ agency: pDup.agency, auditor: nonZero(pDup.auditor) }} />
      <AclStrip label="Payout (a sealed zero)" handle={dup.payout} parties={{ agency: pDup.agency, auditor: nonZero(pDup.auditor), recipient: dup.recipient }} />
      <TxLink hash={LIVE.duplicate.tx} />
    </div>
  )
}

function ReplayReveal({ data }: { data: Protocol }) {
  const h = data.households[Number(LIVE.reveal.householdId)]
  const p = data.programs[Number(h.programId)]
  return (
    <div className="grid gap-4">
      <AclStrip label={`Payout to household #${h.id.toString()}`} handle={h.payout} parties={{ agency: p.agency, auditor: nonZero(p.auditor), recipient: h.recipient }} />
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <KeyRound className="size-4 text-accent-2" />
        The recipient signs a request; the value goes to that wallet only.
      </div>
      <Receipt action="reveal" />
    </div>
  )
}

function ReplayReport({ data }: { data: Protocol }) {
  const p = data.programs[Number(LIVE.report.programId)]
  return (
    <div className="grid gap-4">
      <ProgramHeader p={p} agencyName={data.agencyNames[p.agency.toLowerCase()]} />
      <ReportBlock p={p} r={data.reports[p.id.toString()]} publishTx={LIVE.report.publish} />
      <div className="flex flex-wrap gap-4">
        <TxLink hash={LIVE.report.publish} label="Publish" />
        <TxLink hash={LIVE.report.verify} label="Verify" />
      </div>
      <Receipt action="verify" />
    </div>
  )
}

/* Try: one wallet plays agency, auditor and recipient. */

function Task({ n, title, done, children }: { n: number; title: string; done?: boolean; children?: ReactNode }) {
  return (
    <div className={cx('rounded-2xl border p-4 transition', done ? 'border-ok/40 bg-ok/5' : 'border-line')}>
      <div className="flex items-center gap-3">
        <span className={cx('grid size-7 place-items-center rounded-full text-xs font-bold', done ? 'bg-ok text-white' : 'bg-ink text-ground')}>
          {done ? <Check className="size-4" /> : n}
        </span>
        <span className="font-semibold">{title}</span>
      </div>
      {!done && children && <div className="mt-3">{children}</div>}
    </div>
  )
}

type Mine = { isAgency?: boolean; program?: Program; operator?: boolean }

function useMine(data: Protocol): Mine {
  const { account } = useWallet()
  const [isAgency, setIsAgency] = useState<boolean>()
  const [operator, setOperator] = useState<boolean>()
  useEffect(() => {
    if (!account) return
    readIsAgency(account).then(setIsAgency)
    publicClient.readContract({ address: tokenAddress!, abi: tokenAbi, functionName: 'isOperator', args: [account, lefthandAddress!] }).then(setOperator)
  }, [account, data])
  const me = account?.toLowerCase()
  const mine = data.programs.filter((p) => p.agency.toLowerCase() === me)
  const program = [...mine].reverse().find((p) => p.auditor.toLowerCase() === me) ?? mine[mine.length - 1]
  return { isAgency, program, operator }
}

function TryFund({ data, mine }: { data: Protocol; mine: Mine }) {
  const { wallet, account } = useWallet()
  const [name, setName] = useState('Demo relief')
  const join = useTx()
  const create = useTx()
  const mint = useTx()
  const op = useTx()
  const fund = useTx()
  const round = data.rounds.find((r) => r.open)
  return (
    <div className="grid gap-3">
      <Task n={1} title="Become an agency" done={mine.isAgency}>
        <div className="flex flex-wrap gap-2">
          <input className={cx(inputCls, 'max-w-60')} value={name} onChange={(e) => setName(e.target.value)} aria-label="Agency name" />
          <Button busy={join.busy} disabled={!name || !data.selfServe} icon={<Building2 className="size-4" />} onClick={() => join.run(() => send(wallet!, 'lefthand', 'joinAsAgency', [name]))}>Join</Button>
        </div>
        <TxLine state={join.state} done="You are an agency" />
      </Task>
      <Task n={2} title="Create a program, with you as auditor" done={Boolean(mine.program)}>
        <Button busy={create.busy} disabled={!mine.isAgency || !round} onClick={() => create.run(() => send(wallet!, 'lefthand', 'createProgram', [`${name} program`, tokenAddress, round!.id, toUnits(150), account]))}>
          Create (cap 150 ltUSD)
        </Button>
        <TxLine state={create.state} done="Program created" />
      </Task>
      <Task n={3} title="Get 500 test dollars" done={mint.state.status === 'done'}>
        <Button busy={mint.busy} icon={<Droplets className="size-4" />} onClick={() => mint.run(() => send(wallet!, 'token', 'faucet', [toUnits(500)]))}>Mint ltUSD</Button>
        <TxLine state={mint.state} />
      </Task>
      <Task n={4} title="Let Lefthand move your sealed gift" done={mine.operator}>
        <Button busy={op.busy} icon={<KeyRound className="size-4" />} onClick={() => op.run(() => send(wallet!, 'token', 'setOperator', [lefthandAddress, Math.floor(Date.now() / 1000) + 30 * 86400]))}>Authorize for 30 days</Button>
        <TxLine state={op.state} />
      </Task>
      <Task n={5} title="Send 300, sealed" done={fund.state.status === 'done'}>
        <Button variant="accent" busy={fund.busy} disabled={!mine.program || !mine.operator} icon={<Send className="size-4" />}
          onClick={() => fund.run(async (note) => {
            note('Encrypting the amount in this browser (first time takes ~20s)')
            const enc = await encrypt(lefthandAddress!, account!, [{ type: 'euint64', value: toUnits(300) }])
            note('Sending the sealed amount. Confirm in your wallet')
            return send(wallet!, 'lefthand', 'fund', [mine.program!.id, enc.handles[0], enc.inputProof])
          })}>Send sealed gift</Button>
        <TxLine state={fund.state} done="Sealed gift sent" />
      </Task>
      {fund.state.status === 'done' && <Receipt action="fund" />}
    </div>
  )
}

function EnrollMe({ program, identity, label, onDone }: { program: Program; identity: string; label: string; onDone: (r?: DedupResult) => void }) {
  const { wallet, account } = useWallet()
  const tx = useTx()
  return (
    <div>
      <Button variant="accent" busy={tx.busy} icon={<UserPlus className="size-4" />}
        onClick={() => tx.run(async (note) => {
          note('Encrypting entitlement and ID in this browser')
          const enc = await encrypt(lefthandAddress!, account!, [
            { type: 'euint64', value: toUnits(80) },
            { type: 'euint128', value: idHash(identity) },
          ])
          note('Enrolling. The contract compares the sealed ID with every earlier one')
          const h = await send(wallet!, 'lefthand', 'enroll', [program.id, account!, enc.handles[0], enc.handles[1], enc.inputProof])
          onDone(await readDedup(h))
          return h
        })}>{label}</Button>
      <TxLine state={tx.state} done="Enrolled and settled" />
    </div>
  )
}

function NeedProgram() {
  return <Chip tone="warn" icon={<ArrowLeft className="size-3" />}>Finish step 1 first</Chip>
}

function TryEnroll({ mine, id, setId }: { mine: Mine; id: string; setId: (s: string) => void }) {
  const [r, setR] = useState<DedupResult>()
  if (!mine.program) return <NeedProgram />
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Recipient"><div className={cx(inputCls, 'flex items-center gap-2')}><Wallet className="size-4 text-muted" />You</div></Field>
        <Field label="ID (any text)"><input className={inputCls} value={id} onChange={(e) => setId(e.target.value)} /></Field>
      </div>
      <p className="cipher text-xs text-muted">80 ltUSD entitlement · id hash {hashPreview(id)} · both encrypted before they leave</p>
      <EnrollMe program={mine.program} identity={id} label="Enroll me" onDone={setR} />
      {r && <DedupViz r={r} />}
      {r && <Receipt action="enroll" />}
    </div>
  )
}

function TryDuplicate({ data, mine, id }: { data: Protocol; mine: Mine; id: string }) {
  const [r, setR] = useState<DedupResult>()
  const variant = `  ${id.toLowerCase()} `
  if (!mine.program) return <NeedProgram />
  const h = r && data.households[Number(r.householdId)]
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line p-4">
          <div className="text-sm font-semibold">Same person, typed differently</div>
          <div className="cipher mt-1 whitespace-pre text-sm text-muted">"{variant}"</div>
          <div className="mt-3"><EnrollMe program={mine.program} identity={variant} label="Enroll again" onDone={setR} /></div>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <div className="text-sm font-semibold">Someone on another agency's list</div>
          <div className="cipher mt-1 text-sm text-muted">"{LIVE.duplicate.original}"</div>
          <div className="mt-3"><EnrollMe program={mine.program} identity={LIVE.duplicate.original} label="Enroll them" onDone={setR} /></div>
        </div>
      </div>
      {r && <DedupViz r={r} />}
      {h && (
        <Card className="!p-3">
          <div className="px-1 text-xs text-muted">You are the agency and auditor: reveal the flag and the payout.</div>
          <HouseholdRow h={h} fields={['duplicate', 'payout']} program={mine.program} />
        </Card>
      )}
    </div>
  )
}

function TryReveal({ data }: { data: Protocol }) {
  const { account } = useWallet()
  const mineH = data.households.filter((h) => h.recipient.toLowerCase() === account?.toLowerCase())
  return (
    <div className="grid gap-3">
      <BalanceCard />
      <Card className="!p-3">
        {mineH.length === 0 ? <p className="p-2 text-sm text-muted">Enroll yourself in step 2 first.</p> : [...mineH].reverse().map((h) => (
          <HouseholdRow key={h.id.toString()} h={h} fields={['payout']} program={data.programs[Number(h.programId)]} />
        ))}
      </Card>
    </div>
  )
}

function TryReport({ data, mine }: { data: Protocol; mine: Mine }) {
  if (!mine.program) return <NeedProgram />
  return (
    <div className="grid gap-3">
      <ProgramHeader p={mine.program} agencyName={data.agencyNames[mine.program.agency.toLowerCase()]} />
      <ReportBlock p={mine.program} r={data.reports[mine.program.id.toString()]} />
      <p className="text-sm text-muted">Totals open after 5 settled households. Enroll more in step 2, or replay the live report.</p>
    </div>
  )
}

/* Page */

export default function Tour() {
  const { data } = useProtocol()
  const { account, connect, wrongChain, switchChain } = useWallet()
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  const [mode, setMode] = useState<'replay' | 'try'>('replay')
  const [seen, setSeen] = useState(new Set([0]))
  const [id, setId] = useState(() => `ID-${Math.floor(1000 + Math.random() * 9000)}`)
  const step = STEPS[i]
  const go = (n: number) => {
    setI(n)
    setSeen((s) => new Set(s).add(n))
  }
  return (
    <div>
      <Rise>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight">See it work</h1>
            <p className="mt-1 text-muted">Five steps. Real transactions on BSC testnet.</p>
          </div>
          <div className="flex rounded-full border border-line p-1" role="tablist" aria-label="Mode">
            {([['replay', 'Replay the live run', PlayCircle], ['try', 'Do it yourself', Wallet]] as const).map(([k, label, Icon]) => (
              <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)}
                className={cx('relative flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition', mode === k ? 'text-ground' : 'text-muted hover:text-ink')}>
                {mode === k && <motion.span layoutId="mode" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <Icon className="relative size-4" /><span className="relative">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </Rise>

      <ol className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {STEPS.map((s, n) => {
          const Icon = ICONS[s.key]
          return (
            <li key={s.key} className="min-w-36 flex-1">
              <button onClick={() => go(n)} aria-current={n === i ? 'step' : undefined}
                className={cx('flex w-full items-center gap-2 rounded-2xl border px-3 py-3 text-left text-sm transition', n === i ? 'border-accent bg-accent/10' : 'border-line hover:bg-panel')}>
                <span className={cx('grid size-8 shrink-0 place-items-center rounded-xl', n === i ? 'bg-accent text-on-accent' : seen.has(n) ? 'bg-ink text-ground' : 'bg-panel-2 text-muted')}>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] text-muted">Step {n + 1}</span>
                  <span className="block truncate font-semibold">{s.title}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <Card className="mt-4">
        <AnimatePresence mode="wait">
          <motion.div key={`${mode}-${step.key}`} initial={{ opacity: 0, x: reduce ? 0 : 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : -12 }} transition={{ duration: 0.25 }}>
            <div className="mb-5 flex items-center gap-3">
              {(() => { const Icon = ICONS[step.key]; return <span className="grid size-11 place-items-center rounded-2xl bg-ink text-ground"><Icon className="size-5" /></span> })()}
              <div>
                <h2 className="font-display text-2xl font-bold">{step.title}</h2>
                <p className="text-sm text-muted">{step.line}</p>
              </div>
            </div>
            {!data ? <Loader /> : mode === 'replay' ? (
              <>
                {step.key === 'fund' && <ReplayFund data={data} />}
                {step.key === 'enroll' && <ReplayEnroll data={data} />}
                {step.key === 'duplicate' && <ReplayDuplicate data={data} />}
                {step.key === 'reveal' && <ReplayReveal data={data} />}
                {step.key === 'report' && <ReplayReport data={data} />}
              </>
            ) : !account ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-muted">One wallet plays agency, auditor and recipient. Gas is free from the header.</p>
                <Button onClick={connect} icon={<Wallet className="size-4" />}>Connect</Button>
              </div>
            ) : wrongChain ? (
              <Button variant="accent" onClick={switchChain}>Switch to BSC testnet</Button>
            ) : (
              <TryPanel stepKey={step.key} data={data} id={id} setId={setId} />
            )}
            <TechDetails items={TECH[step.key]} />
          </motion.div>
        </AnimatePresence>
      </Card>

      <div className="mt-4 flex items-center justify-between">
        <Button variant="ghost" disabled={i === 0} icon={<ArrowLeft className="size-4" />} onClick={() => go(i - 1)}>Back</Button>
        <span className="cipher text-sm text-muted">{i + 1}/{STEPS.length}</span>
        {i < STEPS.length - 1 ? (
          <Button onClick={() => go(i + 1)}>Next <ArrowRight className="size-4" /></Button>
        ) : mode === 'replay' ? (
          <Button variant="accent" icon={<Wallet className="size-4" />} onClick={() => { setMode('try'); go(0) }}>Now do it yourself</Button>
        ) : <span />}
      </div>
    </div>
  )
}

function TryPanel({ stepKey, data, id, setId }: { stepKey: StepKey; data: Protocol; id: string; setId: (s: string) => void }) {
  const mine = useMine(data)
  if (mine.isAgency === undefined) return <Loader />
  if (stepKey === 'fund') return <TryFund data={data} mine={mine} />
  if (stepKey === 'enroll') return <TryEnroll mine={mine} id={id} setId={setId} />
  if (stepKey === 'duplicate') return <TryDuplicate data={data} mine={mine} id={id} />
  if (stepKey === 'reveal') return <TryReveal data={data} />
  return <TryReport data={data} mine={mine} />
}
