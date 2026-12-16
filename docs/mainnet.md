# Mainnet readiness

## Same code on BSC mainnet

Lefthand uses `ZamaConfig` from `@fhevm/solidity` 0.14.9. That config already lists BSC mainnet (chain 56) next to BSC testnet (chain 97), so the contract needs no code change to deploy on mainnet.

## Measured on BSC testnet

The benchmark is `contracts/scripts/benchmark-scale.ts`: 60 real enrollments in a fresh round, with real FHE through Zama's relayer. Raw results with a transaction link per row are in [`contracts/benchmarks/bsc-testnet-scale.json`](../contracts/benchmarks/bsc-testnet-scale.json).

| Action | Gas |
| --- | --- |
| Enroll, first ID in a round | 1.71M |
| Each earlier ID in the round adds | 39.5k |
| Enroll with 48 comparisons, the most in one transaction | 3.61M |
| Join as agency | 71k |
| Fund | 844k |
| Publish report | 446k |
| Verify report | 433k |

- Gas price paid was 0.1 gwei, so the heaviest single enroll cost 0.00036 tBNB.
- Encrypting an entitlement and an ID hash took a median of 11.8s (10.8s to 22.8s), run from Node. The browser uses the same SDK.

## Zama compute limits

Zama caps how much FHE work one transaction can do. The limits below were read from Zama's HCULimit contract on BSC testnet. Usage comes from the Hardhat test at 48 comparisons.

| | Limit | Heaviest enroll | Share |
| --- | --- | --- | --- |
| HCU per transaction | 20,000,000 | 8,987,230 | 45% |
| Sequential HCU depth | 5,000,000 | 1,748,002 | 35% |

## Large rounds

Dedup compares each new ID with every earlier ID in its round, so cost grows linearly with round size.

- One transaction does at most 48 comparisons (`MAX_CHECKS_PER_TX`).
- `continueCheck` finishes the rest. Anyone can call it: the agency, a relayer or the household.
- A round of N IDs costs about 1.71M + 39.5k × N gas in total, split across ⌈N/48⌉ transactions.
- Rounds keep this bounded. A coordinator opens one round per response, for example a district or a disaster, so dedup covers the population that can actually double-enroll.

## What changes for mainnet

| Testnet | Mainnet |
| --- | --- |
| ltUSD with a public faucet | A confidential stablecoin (ERC-7984) |
| Self-serve agencies switched on | Switched off; the coordinator registers agencies |
| One deployer key as coordinator | A multisig as coordinator |
| Demo gas button | Removed |

## Open questions

- **Cost per enrollment grows with round size.** The fix above is to scope rounds tightly; a sharded dedup that reveals nothing is future work.
- **Recipient addresses are public.** Agencies should issue a fresh address per household per program. See [privacy.md](privacy.md).
- **ID normalization is a convention.** Agencies must agree on it off-chain.
- **No external audit yet.**
