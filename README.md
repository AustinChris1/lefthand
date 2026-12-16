# Lefthand

> "When you give, do not let your left hand know what your right hand is doing."

Confidential, verifiable humanitarian aid on BNB Chain using Zama FHE. Agencies enroll households with encrypted entitlements and encrypted identity hashes, duplicates are caught across agencies without any list being revealed, payouts land as confidential ERC-7984 transfers, and program totals are published only through KMS-signed public decryption that the contract itself verifies.

**Live app:** https://lefthand-delta.vercel.app · **Network:** BNB Smart Chain testnet (97) · **Track:** Zama

## The mark

Two cupped hands hold the gift: the right hand is drawn solid and gives in full, the left is drawn as an outline that never sees, and the gift sits sealed between them.

## Why

- Beneficiary lists are among the most sensitive datasets in a crisis: they name the most vulnerable people and where they are.
- Agencies cannot share lists with each other, so the same household can enroll with several agencies while others get nothing.
- Donors receive totals as reports, not proofs.

Lefthand keeps every per-household value encrypted on-chain, compares identities homomorphically across agencies, and exposes only aggregate totals, only after a minimum cohort, only with a decryption proof the contract checks.

## How it works

| Step | Who | What happens on-chain |
| --- | --- | --- |
| Fund | Donor | Amount encrypted in the browser, pulled with `confidentialTransferFrom` into the program pool |
| Enroll | Agency | `euint64` entitlement and `euint128` identity hash, one input proof |
| Dedup | Contract | `FHE.eq` against every earlier identity in the round, OR-folded into an encrypted duplicate flag, chunked 48 comparisons per tx |
| Settle | Contract | `pay = !duplicate && entitlement <= cap && entitlement <= funded - disbursed`; payout is `select(pay, entitlement, 0)` so rejections are indistinguishable from payments |
| Report | Anyone | After 5 new settled households, totals are made publicly decryptable; `verifyReport` stores them only if `FHE.checkSignatures` passes |

## Confidentiality design

| Value | Type | Public | Donor | Agency | Auditor | Recipient |
| --- | --- | --- | --- | --- | --- | --- |
| Entitlement | `euint64` | no | no | yes | yes | no |
| Identity hash | `euint128` | no | no | no | no | no |
| Duplicate flag | `ebool` | no | no | after settle | after settle | no |
| Payout | `euint64` | no | no | yes | yes | yes |
| Program totals (6) | `euint64` | after report | after report | yes | yes | after report |
| Program rules (cap, token, round, auditor) | clear | yes | yes | yes | yes | yes |

The identity hash is decryptable by no one, only the contract computes on it. Auditor access is scoped per program: an auditor sees only programs that name them.

### Canonical identity hash

`idHash = first 16 bytes of keccak256(utf8(identity.trim().toLowerCase()))`, as a `uint128`. Agencies must apply the same normalization for cross-agency matching to work; the hash is encrypted client-side before it leaves the browser.

### Threat model and known limits

- **Recipient addresses and timing are public.** ERC-7984 transfer events reveal that an address received something. Use a fresh address per household per program.
- **Probing the registry.** Only registered agencies can enroll, enrollment counts are public, and the duplicate flag is only shared with the enrolling agency and auditor after settlement.
- **Differencing aggregates.** Totals open only after at least 5 newly settled households (`MIN_REPORT_COHORT`).
- **Dedup cost is O(n) per enrollment.** Large rounds continue across transactions with `continueCheck`, which anyone can call.
- **Self-serve agencies** (`setSelfServeAgencies`) exist so judges can try the agency flow on testnet. It is a coordinator switch and stays off on mainnet.
- **ltUSD** is a testnet ERC-7984 with a public faucet. Production would use a confidential stablecoin such as cUSDT.

## Repository

```
contracts/   Hardhat 3 + @fhevm/solidity 0.14.9, OpenZeppelin confidential contracts 0.5.3
  contracts/Lefthand.sol            program, dedup, settlement, reports
  contracts/LefthandTestDollar.sol  testnet ERC-7984 with faucet
  test/Lefthand.ts                  10 tests: ACL scoping, dedup, cap, underfunding, reports, forged proofs, chunking
  ignition/modules/Lefthand.ts      deploys both, seeds a round, enables self-serve
web/         Vite + React + Tailwind, @fhevm/sdk in the browser (encrypt, user decrypt, public decrypt)
```

## Run it

```bash
# contracts
cd contracts
npm install
npm test

# deploy to BSC testnet (needs a funded testnet key)
npx hardhat keystore set BSC_TESTNET_RPC_URL
npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY
npm run deploy:bscTestnet        # also writes web/src/deployment.json

# web
cd ../web
pnpm install
pnpm dev
```

## Using the demo

1. **Donor:** mint ltUSD, set Lefthand as operator, send a sealed gift to a program.
2. **Agency:** join (testnet), create a program with a public cap and optional auditor, enroll households. Enroll the same identity from a second agency wallet to see it blocked.
3. **Recipient:** connect the recipient wallet and reveal the payout. No one else's is visible.
4. **Ledger:** after 5 households settle, publish and verify the report; totals are recorded on-chain with the KMS proof.
