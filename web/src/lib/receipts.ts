// What each action leaves public, what it seals, and who can open it. Mirrors the FHE.allow calls in Lefthand.sol.
export type Action = 'join' | 'createProgram' | 'fund' | 'enroll' | 'reveal' | 'publish' | 'verify'

export type Receipt = {
  title: string
  next?: string
  public: string[]
  sealed: string[]
  canOpen: { what: string; who: string[] }[]
  later?: string[]
}

export const RECEIPTS: Record<Action, Receipt> = {
  join: {
    title: 'You are an agency',
    next: 'Create a program with a public cap.',
    public: ['Agency name', 'Agency wallet'],
    sealed: [],
    canOpen: [],
  },
  createProgram: {
    title: 'Program created',
    next: 'Fund it with a sealed amount.',
    public: ['Name', 'Cap per household', 'Token', 'Dedup round', 'Auditor wallet'],
    sealed: ['Six running totals'],
    canOpen: [{ what: 'Totals', who: ['Agency', 'Auditor'] }],
    later: ['Totals, after 5 settled households and a report'],
  },
  fund: {
    title: 'Sealed gift sent',
    next: 'Enroll a household.',
    public: ['Program', 'Donor wallet', 'Time'],
    sealed: ['Amount'],
    canOpen: [{ what: 'Pool total', who: ['Agency', 'Auditor'] }],
    later: ['Pool total, in the next report'],
  },
  enroll: {
    title: 'Household enrolled',
    next: 'Open the payout with the recipient wallet.',
    public: ['Program', 'Recipient wallet', 'Time', 'Position in round'],
    sealed: ['Entitlement', 'ID hash', 'Duplicate flag', 'Payout'],
    canOpen: [
      { what: 'Entitlement', who: ['Agency', 'Auditor'] },
      { what: 'ID hash', who: ['No one'] },
      { what: 'Duplicate flag', who: ['Agency', 'Auditor'] },
      { what: 'Payout', who: ['Recipient', 'Agency', 'Auditor'] },
    ],
    later: ['Counts and sums, in the next report'],
  },
  reveal: {
    title: 'Opening a sealed value',
    public: ['Nothing new: decryption happens off-chain'],
    sealed: ['The value stays sealed on-chain'],
    canOpen: [{ what: 'This result', who: ['Your wallet'] }],
  },
  publish: {
    title: 'Report published',
    next: 'Verify it so the totals are stored on-chain.',
    public: ['Six program totals become decryptable by anyone'],
    sealed: ['Every per-household value'],
    canOpen: [{ what: 'Totals', who: ['Everyone'] }],
  },
  verify: {
    title: 'Report verified on-chain',
    public: ['Funded, disbursed, paid, duplicates, over cap, underfunded'],
    sealed: ['Every per-household value'],
    canOpen: [{ what: 'Totals', who: ['Everyone, with a KMS proof the contract checked'] }],
  },
}

export const receiptFor = (a: Action) => RECEIPTS[a]
