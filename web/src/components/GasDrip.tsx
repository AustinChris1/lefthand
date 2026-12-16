import { AnimatePresence, motion } from 'framer-motion'
import { Check, Fuel, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatEther, parseEther } from 'viem'
import { useWallet, publicClient } from '../lib/wallet'

const LOW = parseEther('0.002')

/** Offers testnet gas from the app's drip when the connected wallet has almost none. */
export function GasDrip() {
  const { account, wrongChain } = useWallet()
  const [balance, setBalance] = useState<bigint>()
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [msg, setMsg] = useState<string>()

  useEffect(() => {
    if (!account) return
    let alive = true
    const read = () => publicClient.getBalance({ address: account }).then((b) => alive && setBalance(b)).catch(() => {})
    read()
    const t = setInterval(read, 15000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [account, state])

  if (!account || wrongChain || balance === undefined) return null
  if (balance >= LOW && state !== 'done') return null

  async function drip() {
    setState('busy')
    setMsg(undefined)
    try {
      const r = await fetch('/api/drip', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: account }) })
      const j = (await r.json()) as { error?: string; amount?: string }
      if (!r.ok) throw new Error(j.error || 'Drip failed')
      setState('done')
      setMsg(`+${j.amount} tBNB`)
    } catch (e) {
      setState('error')
      setMsg((e as Error).message)
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={drip}
        disabled={state === 'busy' || state === 'done'}
        title={msg ?? `Balance ${formatEther(balance)} tBNB`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-2/15 px-4 text-sm font-semibold text-accent-2 transition hover:bg-accent-2/25 disabled:opacity-80"
      >
        {state === 'busy' ? <Loader2 className="size-4 animate-spin" /> : state === 'done' ? <Check className="size-4" /> : <Fuel className="size-4" />}
        <span className="hidden sm:inline">{state === 'done' ? msg : 'Get demo gas'}</span>
      </button>
      <AnimatePresence>
        {state === 'error' && msg && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-line bg-ground p-3 text-xs text-warn shadow-lg">
            {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
