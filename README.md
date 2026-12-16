# Lefthand

Aid agencies can catch duplicate enrollments across each other without sharing their beneficiary lists. Donors get totals the contract has verified.

Built on Zama FHE on BNB Smart Chain testnet.

- **Live app:** https://lefthand-delta.vercel.app
- **Track:** Zama, BNB Privacy Hackathon

> "When you give, do not let your left hand know what your right hand is doing." Matthew 6:3

## The problem

- Beneficiary lists name the most vulnerable people in a crisis. They should not be shared.
- Because agencies cannot share lists, one household can enroll with several agencies while others get nothing.
- Donors receive totals in reports, with no proof behind them.

## What Lefthand does

1. A donor funds a program. The amount is encrypted in the browser.
2. An agency enrolls a household. The entitlement and the ID hash are encrypted in the browser.
3. The contract compares the encrypted ID with every earlier ID in the round, across all agencies. A duplicate is paid an encrypted zero.
4. Only the recipient, the agency and the program's auditor can decrypt the payout.
5. After 5 households settle, anyone can publish the program totals. The contract stores them only if Zama's decryption proof checks out.

## Try it

Open the app and go to **Tour**:

- **Replay the live run** walks through real testnet transactions, including a duplicate caught across two agencies. It needs no wallet.
- **Do it yourself** uses one wallet as agency, auditor and recipient, about 2 minutes end to end. If the wallet has no test BNB, use the **Get demo gas** button in the header.

## Deployed on BSC testnet

| Contract | Address |
| --- | --- |
| Lefthand | [`0xdC4512EcC16D0EF5C6FF99D022f940759cF385f7`](https://testnet.bscscan.com/address/0xdC4512EcC16D0EF5C6FF99D022f940759cF385f7) |
| ltUSD (test ERC-7984 token) | [`0x322D12a30Bd7D665cfe90227203Cd07eBEc13812`](https://testnet.bscscan.com/address/0x322D12a30Bd7D665cfe90227203Cd07eBEc13812) |

Transactions from the live run:

| Step | Transaction |
| --- | --- |
| Donor funds a program | [0x96b5…344f](https://testnet.bscscan.com/tx/0x96b5c41f337009bd96648c9ec5a9707f515174a1b10c6ee6385a7f0c2bd0344f) |
| Agency enrolls a household | [0x24d8…8c13](https://testnet.bscscan.com/tx/0x24d8fe76084cd33957907805135d0bc0f5a3b91891e3dea1ceb610c199978c13) |
| Second agency enrolls the same person, blocked | [0xc421…4d50](https://testnet.bscscan.com/tx/0xc42163a2788638667b3c9c13caf1264696660b079a8167370041b954c9b14d50) |
| Totals published | [0x289d…c73d](https://testnet.bscscan.com/tx/0x289da78267f1fc4604c534ab5bdf4b80b4cdff774486172c7978ef068be7c73d) |
| Totals verified and stored | [0x03b7…b339](https://testnet.bscscan.com/tx/0x03b733c3af4c20c55633994db6d16b7f3ab25b62f94ab3f50acfd8531addb339) |

Verified totals: funded 1,000, disbursed 470, 5 households paid, 1 over cap, 6 households settled.

## What stays private

| Value | Who can decrypt |
| --- | --- |
| Donation amount | Agency and auditor, as part of the pool total |
| Entitlement | Agency and auditor |
| ID hash | No one |
| Duplicate flag | Agency and auditor |
| Payout | Recipient, agency and auditor |
| Program totals | Agency and auditor; everyone after a verified report |

**Public:** program rules, recipient addresses, transaction times and enrollment counts.

Details and limits: [docs/privacy.md](docs/privacy.md).

## Proof it works

- 14 contract tests and 31 web tests: [docs/testing.md](docs/testing.md).
- A 60-household gas benchmark on testnet: [docs/mainnet.md](docs/mainnet.md).
- The tour was run end to end in a browser on testnet with a fresh wallet.

## Run it locally

```bash
# contracts: Hardhat 3, @fhevm/solidity 0.14.9, OpenZeppelin confidential contracts 0.5.3
cd contracts
npm install
npm test

# web: Vite, React, Tailwind, @fhevm/sdk
cd ../web
pnpm install
pnpm test
pnpm dev
```

To deploy your own copy, put a funded BSC testnet key in `contracts/.env` as `BSC_TESTNET_PRIVATE_KEY`, then run `npm run deploy:bscTestnet`. This also writes the new addresses into `web/src/deployment.json`.

## Repository

```
contracts/contracts/Lefthand.sol    programs, encrypted dedup, settlement, reports
contracts/test/Lefthand.ts          contract tests
contracts/scripts/                  live testnet run and gas benchmark
web/src/pages/app/Tour.tsx          guided tour
web/src/lib/                        FHE client, contract reads, receipts
web/api/drip.ts                     demo gas for testers
docs/                               privacy, mainnet readiness, testing
```

## The mark

Two hands hold the gift. The right hand is solid and gives. The left is only an outline and never sees. The gift sits sealed between them.
