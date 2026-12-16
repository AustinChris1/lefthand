# Testing

## Contracts: 14 tests

```bash
cd contracts && npm install && npm test
```

Runs against Zama's FHEVM mock in Hardhat.

| Test | Checks |
| --- | --- |
| Coordinator role | Unregistered wallets cannot create programs |
| Self-serve switch | Only the coordinator can turn self-serve on |
| Funding | Pool total is readable by agency and auditor, not by another agency |
| Payout | An eligible household gets its exact entitlement |
| Cross-agency duplicate | Same ID with different spacing and case is blocked; the other agency learns nothing |
| Cap | Entitlement above the public cap pays zero |
| Underfunding | The contract never pays more than the pool holds |
| Report threshold | Fewer than 5 new households cannot publish; totals verify on-chain |
| Forged report | Altered totals fail `FHE.checkSignatures` |
| Large rounds | Past 48 IDs, `continueCheck` finishes the comparison and still catches the duplicate |
| Compute budget | The heaviest enroll stays under Zama's per-transaction limits |
| One wallet | A single wallet can be agency, auditor and recipient (the tour path) |
| Program ownership | Only the program's agency can enroll into it |
| Closed round | No enrollments or new programs after the round closes |

## Web: 31 tests

```bash
cd web && pnpm install && pnpm test
```

| File | Checks |
| --- | --- |
| `src/lib/format.test.ts` | ID hash test vector and normalization, token units, display helpers |
| `src/lib/dedup.test.ts` | Reading dedup progress from enroll transaction events |
| `src/lib/receipts.test.ts` | Privacy receipts agree with the contract's permissions |
| `src/lib/report.test.ts` | Report re-check rejects any altered total; tour data is valid |
| `src/lib/scale.test.ts` | Gas fit and median used on the landing page |
| `src/lib/hidden.test.ts` | Test data is hidden from public views, real programs are not |
| `api/_rules.test.ts` | Gas drip address check, IP parsing and cooldown |

## Live testnet runs

These run against BSC testnet with real FHE through Zama's relayer.

| Script | What it does |
| --- | --- |
| `contracts/scripts/seed-demo.ts` | Full flow on a fresh deployment: fund, enroll, duplicate, decrypt as each role, publish and verify a report |
| `contracts/scripts/benchmark-scale.ts` | Enrolls 60 households and records gas and encryption time; output in `contracts/benchmarks/` |

The guided tour was also run end to end in a browser with a fresh wallet:

1. Joined as an agency, created a program and funded it with a sealed 300.
2. Enrolled itself and was paid 80.
3. Enrolled again with different spacing and case, and was blocked with a payout of 0.
4. Decrypted its balance: 280.
