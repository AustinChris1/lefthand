import { motion } from 'framer-motion'
import { Building2, Eye, Globe, HeartHandshake, Loader2, Lock, ScanEye, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Address, Hex } from 'viem'
import { checkAccess } from '../lib/acl'
import { short } from '../lib/format'
import { useWallet } from '../lib/wallet'
import { cx } from './ui'

const ICON = { Public: Globe, Agency: Building2, Auditor: ScanEye, Recipient: HeartHandshake, You: User }
type Who = keyof typeof ICON

/** One sealed value and, live from Zama's ACL, who can open it. */
export function AclStrip({ label, handle, parties }: { label: string; handle?: Hex; parties: { agency?: Address; auditor?: Address; recipient?: Address } }) {
  const { account } = useWallet()
  const cols: { who: Who; account?: Address }[] = [
    { who: 'Public' },
    ...(parties.agency ? [{ who: 'Agency' as const, account: parties.agency }] : []),
    ...(parties.auditor ? [{ who: 'Auditor' as const, account: parties.auditor }] : []),
    ...(parties.recipient ? [{ who: 'Recipient' as const, account: parties.recipient }] : []),
    ...(account ? [{ who: 'You' as const, account }] : []),
  ]
  const [res, setRes] = useState<boolean[]>()
  useEffect(() => {
    if (!handle) return
    const accts = cols.slice(1).map((c) => c.account)
    checkAccess([handle], accts).then(([r]) => setRes([r.pub, ...r.accounts]))
  }, [handle, account])
  return (
    <div className="rounded-2xl border border-line bg-ground p-3">
      <div className="mb-2 flex items-center gap-2 text-sm">
        <Lock className="size-3.5 text-accent" />
        <span className="font-semibold">{label}</span>
        <span className="cipher text-xs text-muted">{handle ? `${handle.slice(0, 10)}…` : ''}</span>
        <span className="ml-auto hidden text-[11px] text-muted sm:inline">live from Zama ACL</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {cols.map((c, i) => {
          const Icon = ICON[c.who]
          const ok = res?.[i]
          return (
            <motion.span
              key={c.who}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium', ok ? 'bg-accent/15 text-accent' : 'bg-panel-2 text-muted')}
            >
              <Icon className="size-3.5" />
              {c.who}
              {c.account && <span className="cipher opacity-70">{short(c.account, 3)}</span>}
              {res === undefined ? <Loader2 className="size-3.5 animate-spin" /> : ok ? <Eye className="size-3.5" aria-label="can open" /> : <Lock className="size-3.5" aria-label="sealed" />}
            </motion.span>
          )
        })}
      </div>
    </div>
  )
}
