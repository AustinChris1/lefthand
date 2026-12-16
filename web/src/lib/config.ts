import { type Address, isAddress } from 'viem'
import { bscTestnet } from 'viem/chains'
import deployment from '../deployment.json'

const env = import.meta.env

function pick(envValue: string | undefined, fallback: string): Address | undefined {
  const v = (envValue || fallback || '').trim()
  return isAddress(v) ? (v as Address) : undefined
}

export const chain = bscTestnet
export const rpcUrl: string = env.VITE_BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com'
// Zama verifies the FHE public key against KMSGeneration on Sepolia.
export const sepoliaRpcUrl: string = env.VITE_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'

export const lefthandAddress = pick(env.VITE_LEFTHAND_ADDRESS, deployment.lefthand)
export const tokenAddress = pick(env.VITE_TOKEN_ADDRESS, deployment.token)
export const isDeployed = Boolean(lefthandAddress && tokenAddress)

export const explorer = 'https://testnet.bscscan.com'
export const faucetUrl = 'https://www.bnbchain.org/en/testnet-faucet'
export const repoUrl = 'https://github.com/AustinChris1/lefthand'

export const TOKEN_DECIMALS = 6
