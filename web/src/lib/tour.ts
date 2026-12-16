import type { Hex } from 'viem'

// Transactions from the live end-to-end run on BSC testnet (see README).
export const LIVE = {
  fund: { tx: '0x96b5c41f337009bd96648c9ec5a9707f515174a1b10c6ee6385a7f0c2bd0344f' as Hex, programId: 0n },
  enroll: { tx: '0x24d8fe76084cd33957907805135d0bc0f5a3b91891e3dea1ceb610c199978c13' as Hex, householdId: 7n },
  duplicate: {
    tx: '0xc42163a2788638667b3c9c13caf1264696660b079a8167370041b954c9b14d50' as Hex,
    householdId: 6n,
    matches: 1n,
    typed: ' NID-4471-1180 ',
    original: 'NID-4471-1180',
  },
  reveal: { householdId: 7n },
  report: {
    programId: 0n,
    publish: '0x289da78267f1fc4604c534ab5bdf4b80b4cdff774486172c7978ef068be7c73d' as Hex,
    verify: '0x03b733c3af4c20c55633994db6d16b7f3ab25b62f94ab3f50acfd8531addb339' as Hex,
  },
} as const

export const STEPS = [
  { key: 'fund', title: 'Fund', line: 'A donor sends an amount nobody else can read.' },
  { key: 'enroll', title: 'Enroll', line: 'An agency adds a household. Entitlement and ID are sealed in the browser.' },
  { key: 'duplicate', title: 'Catch duplicate', line: 'Same person, different agency. Caught without either list being shown.' },
  { key: 'reveal', title: 'Reveal payout', line: 'Only the recipient wallet can open what it was paid.' },
  { key: 'report', title: 'Verify report', line: 'Totals open for everyone, with a proof the contract checks.' },
] as const

export type StepKey = (typeof STEPS)[number]['key']

export const TECH: Record<StepKey, readonly string[]> = {
  fund: [
    "The amount is encrypted in the browser with Zama's FHE public key (@fhevm/sdk)",
    'fund(programId, externalEuint64, inputProof) pulls it with ERC-7984 confidentialTransferFrom',
    'The pool total is an euint64; the ACL lets only the agency and auditor decrypt it',
  ],
  enroll: [
    'Entitlement (euint64) and ID hash (euint128) are encrypted together under one input proof',
    'ID hash = first 16 bytes of keccak256(trimmed, lowercased ID)',
    'FHE.eq against every earlier ID in the round, OR-folded into one encrypted flag',
    'Up to 48 comparisons per transaction; continueCheck finishes larger rounds',
  ],
  duplicate: [
    'No one can decrypt an ID hash; only the contract computes on it',
    'payout = select(not duplicate and within cap and affordable, entitlement, 0)',
    'A rejection is an encrypted zero transfer, so it looks the same as a payment',
  ],
  reveal: [
    'User decryption: an EIP-712 signed permit, valid for one day',
    "Zama's KMS re-encrypts the value to a key held only by this browser",
    'The ACL check isAllowed(handle, wallet) runs before anything is released',
  ],
  report: [
    'publishReport needs 5 newly settled households (MIN_REPORT_COHORT)',
    'It marks the six totals publicly decryptable with FHE.makePubliclyDecryptable',
    'verifyReport stores them only if FHE.checkSignatures accepts the KMS proof',
  ],
}
