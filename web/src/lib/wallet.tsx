import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  type Address,
  type EIP1193Provider,
  type WalletClient,
  createPublicClient,
  createWalletClient,
  custom,
  http,
  numberToHex,
} from 'viem'
import { chain, rpcUrl } from './config'

declare global {
  interface Window {
    ethereum?: EIP1193Provider & { on?: (e: string, f: (...a: unknown[]) => void) => void; removeListener?: (e: string, f: (...a: unknown[]) => void) => void }
  }
}

export const publicClient = createPublicClient({ chain, transport: http(rpcUrl), batch: { multicall: true } })

type WalletState = {
  account?: Address
  chainId?: number
  wallet?: WalletClient
  hasProvider: boolean
  wrongChain: boolean
  connect: () => Promise<void>
  switchChain: () => Promise<void>
  disconnect: () => void
}

const Ctx = createContext<WalletState | null>(null)

export function WalletProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Address>()
  const [chainId, setChainId] = useState<number>()
  const eth = typeof window !== 'undefined' ? window.ethereum : undefined

  const wallet = useMemo(
    () => (eth && account ? createWalletClient({ account, chain, transport: custom(eth) }) : undefined),
    [eth, account],
  )

  useEffect(() => {
    if (!eth) return
    const onAccounts = (a: unknown) => setAccount((a as Address[])[0])
    const onChain = (c: unknown) => setChainId(Number(c as string))
    eth.request({ method: 'eth_accounts' }).then((a) => onAccounts(a)).catch(() => {})
    eth.request({ method: 'eth_chainId' }).then((c) => onChain(c)).catch(() => {})
    eth.on?.('accountsChanged', onAccounts)
    eth.on?.('chainChanged', onChain)
    return () => {
      eth.removeListener?.('accountsChanged', onAccounts)
      eth.removeListener?.('chainChanged', onChain)
    }
  }, [eth])

  const switchChain = useCallback(async () => {
    if (!eth) return
    const hex = numberToHex(chain.id)
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex }] })
    } catch {
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: hex,
            chainName: 'BNB Smart Chain Testnet',
            nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
            rpcUrls: [rpcUrl],
            blockExplorerUrls: ['https://testnet.bscscan.com'],
          },
        ],
      })
    }
  }, [eth])

  const connect = useCallback(async () => {
    if (!eth) {
      window.open('https://metamask.io/download/', '_blank')
      return
    }
    const a = (await eth.request({ method: 'eth_requestAccounts' })) as Address[]
    setAccount(a[0])
    const c = Number(await eth.request({ method: 'eth_chainId' }))
    setChainId(c)
    if (c !== chain.id) await switchChain()
  }, [eth, switchChain])

  const value: WalletState = {
    account,
    chainId,
    wallet,
    hasProvider: Boolean(eth),
    wrongChain: Boolean(account && chainId !== chain.id),
    connect,
    switchChain,
    disconnect: () => setAccount(undefined),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useWallet() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useWallet outside WalletProvider')
  return v
}
