# Privacy design

## What is encrypted and who can open it

| Value | Type | Public | Donor | Agency | Auditor | Recipient |
| --- | --- | --- | --- | --- | --- | --- |
| Donation amount | `euint64` | no | no | via pool total | via pool total | no |
| Entitlement | `euint64` | no | no | yes | yes | no |
| ID hash | `euint128` | no | no | no | no | no |
| Duplicate flag | `ebool` | no | no | after settle | after settle | no |
| Payout | `euint64` | no | no | yes | yes | yes |
| Six program totals | `euint64` | after a report | after a report | yes | yes | after a report |
| Program rules: name, cap, token, round, auditor | clear | yes | yes | yes | yes | yes |

Each "yes" is an `FHE.allow` call in `Lefthand.sol`. The app's "Who can see" button reads these permissions live from Zama's ACL contract, so you can check this table against the chain.

No one can decrypt an ID hash. Only the contract compares ID hashes.

Each program names its own auditor, so an auditor sees only the programs that name them.

## The six totals

Funded, disbursed, households paid, duplicates blocked, over cap, underfunded.

## How a payout is decided

```
duplicate = OR over earlier IDs in the round of (id == earlier)
pay       = not duplicate AND entitlement <= cap AND entitlement <= funded - disbursed
payout    = pay ? entitlement : 0
```

The contract computes all of this on encrypted values. A rejected household still receives a transfer, of an encrypted zero, so a rejection looks the same as a payment on-chain.

## ID hash

`idHash = first 16 bytes of keccak256(utf8(id.trim().toLowerCase()))`, read as a `uint128`.

Every agency must normalize IDs the same way for cross-agency matching to work. The browser computes the hash and encrypts it before sending.

Test vector: `NID-4471-1180` gives `0xe317ef63dd087f4b5e17505c65646a35`.

## Reports

- `publishReport` works only after at least 5 new households have settled since the last report. This stops anyone from learning one household's amount by comparing two reports.
- It makes the six totals publicly decryptable.
- `verifyReport` stores the totals only if `FHE.checkSignatures` accepts the decryption proof from Zama's KMS.
- Anyone can re-check a stored report: the app's "Re-check yourself" button decrypts the published totals again and compares them with the stored ones.

## Known limits

- **Recipient addresses and timing are public.** Token transfer events show that an address received something. Use a fresh address per household per program.
- **Enrollment counts are public.** Anyone can see how many households a program has, but not who they are or what they get.
- **Agencies must agree on ID normalization.** Different formats for the same person will not match.
- **Self-serve agencies are a testnet switch.** On mainnet the coordinator registers agencies.
- **ltUSD is a testnet token with a public faucet.** Mainnet would use a confidential stablecoin.
