import { motion } from 'framer-motion'
import { Droplets, Eye, HandCoins, KeyRound, Lock, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Hex } from 'viem'
import { Gate, Loader } from '../../components/app'
import { Button, Card, Chip, Field, Rise, Sealed, TxLine, inputCls, useTx } from '../../components/ui'
import { tokenAbi } from '../../lib/abi'
import { lefthandAddress, tokenAddress } from '../../lib/config'
import { encrypt, userDecrypt } from '../../lib/fhe'
import { errMsg, fromUnits, toUnits } from '../../lib/format'
import { send, useProtocol } from '../../lib/protocol'
import { publicClient, useWallet } from '../../lib/wallet'

export function BalanceCard() {
  const { wallet, account } = useWallet()
  const [handle, setHandle] = useState<Hex>()
  const [value, setValue] = useState<bigint>()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  useEffect(() => {
    if (!account) return
    publicClient.readContract({ address: tokenAddress!, abi: tokenAbi, functionName: 'confidentialBalanceOf', args: [account] }).then((h) => setHandle(h as Hex))
  }, [account, busy])
  async function reveal() {
    setBusy(true)
    setErr(undefined)
    try {
      const h = (await publicClient.readContract({ address: tokenAddress!, abi: tokenAbi, functionName: 'confidentialBalanceOf', args: [account!] })) as Hex
      setHandle(h)
      const [v] = await userDecrypt(wallet!, tokenAddress!, [h])
      setValue((v as bigint) ?? 0n)
    } catch (e) {
      setErr(errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-ink p-4 text-ground">
      <Lock className="size-5 text-accent" />
      <div>
        <div className="text-xs opacity-70">Your ltUSD balance</div>
        <div className="text-xl"><Sealed handle={handle} value={value} format={fromUnits} /></div>
      </div>
      <Button className="ml-auto !bg-ground !text-ink" busy={busy} icon={<Eye className="size-4" />} onClick={reveal}>Reveal</Button>
      {err && <span className="w-full text-sm text-accent">{err}</span>}
    </div>
  )
}

const Step = ({ n, done }: { n: number; done?: boolean }) => (
  <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${done ? 'bg-ok text-white' : 'bg-ink text-ground'}`}>{n}</span>
)

export default function Donor() {
  const { wallet, account } = useWallet()
  const { data } = useProtocol()
  const [faucetAmt, setFaucetAmt] = useState('1000')
  const [amount, setAmount] = useState('250')
  const [programId, setProgramId] = useState('0')
  const [operator, setOperator] = useState<boolean>()
  const faucet = useTx()
  const approve = useTx()
  const fund = useTx()

  useEffect(() => {
    if (!account || !lefthandAddress) return
    publicClient.readContract({ address: tokenAddress!, abi: tokenAbi, functionName: 'isOperator', args: [account, lefthandAddress] }).then(setOperator)
  }, [account, approve.state.status])

  return (
    <Gate>
      <Rise>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Give</h1>
        <p className="mt-1 text-muted">Your amount is encrypted in this browser before it leaves.</p>
      </Rise>
      <div className="mt-6"><BalanceCard /></div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Rise delay={0.05}>
          <Card className="h-full">
            <div className="mb-4 flex items-center gap-2"><Step n={1} /><Droplets className="size-4" /><h2 className="font-display text-lg font-bold">Get test dollars</h2></div>
            <Field label="Amount"><input className={inputCls} inputMode="decimal" value={faucetAmt} onChange={(e) => setFaucetAmt(e.target.value)} /></Field>
            <Button className="mt-4 w-full" busy={faucet.busy} icon={<Droplets className="size-4" />}
              onClick={() => faucet.run(() => send(wallet!, 'token', 'faucet', [toUnits(faucetAmt)]))}>Mint ltUSD</Button>
            <TxLine state={faucet.state} />
          </Card>
        </Rise>
        <Rise delay={0.1}>
          <Card className="h-full">
            <div className="mb-4 flex items-center gap-2"><Step n={2} done={operator} /><KeyRound className="size-4" /><h2 className="font-display text-lg font-bold">Authorize Lefthand</h2></div>
            <div className="flex items-center gap-2 text-sm text-muted">
              {operator ? <Chip tone="ok">Operator set</Chip> : <Chip>30-day operator</Chip>}
            </div>
            <Button className="mt-4 w-full" variant={operator ? 'ghost' : 'solid'} busy={approve.busy} icon={<KeyRound className="size-4" />}
              onClick={() => approve.run(() => send(wallet!, 'token', 'setOperator', [lefthandAddress, Math.floor(Date.now() / 1000) + 30 * 86400]))}>
              {operator ? 'Renew' : 'Set operator'}
            </Button>
            <TxLine state={approve.state} />
          </Card>
        </Rise>
        <Rise delay={0.15}>
          <Card className="h-full">
            <div className="mb-4 flex items-center gap-2"><Step n={3} /><HandCoins className="size-4" /><h2 className="font-display text-lg font-bold">Fund a program</h2></div>
            {!data ? <Loader /> : (
              <div className="flex flex-col gap-3">
                <Field label="Program">
                  <select className={inputCls} value={programId} onChange={(e) => setProgramId(e.target.value)}>
                    {data.programs.map((p) => <option key={p.id.toString()} value={p.id.toString()}>#{p.id.toString()} {p.name}</option>)}
                  </select>
                </Field>
                <Field label="Amount, sealed" icon={<Lock className="size-3" />}><input className={inputCls} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                <Button variant="accent" busy={fund.busy} disabled={!data.programs.length || !operator} icon={<Send className="size-4" />}
                  onClick={() => fund.run(async (note) => {
                    note('Encrypting in your browser')
                    const enc = await encrypt(lefthandAddress!, account!, [{ type: 'euint64', value: toUnits(amount) }])
                    note('Sending sealed amount')
                    return send(wallet!, 'lefthand', 'fund', [BigInt(programId), enc.handles[0], enc.inputProof])
                  })}>Send sealed gift</Button>
              </div>
            )}
            <TxLine state={fund.state} />
          </Card>
        </Rise>
      </div>
      {fund.state.status === 'done' && (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mt-6 flex items-center justify-center gap-3 rounded-3xl border border-line p-6">
          <Lock className="size-5 text-accent" />
          <span className="font-display text-lg font-bold">Given. Your amount stays sealed in the pool.</span>
        </motion.div>
      )}
    </Gate>
  )
}
