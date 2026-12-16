// Test data kept off public views: the gas benchmark (program 3, round 1) and a scripted tour run (program 4).
const PROGRAMS = new Set(['3', '4'])
const ROUNDS = new Set(['1'])
const AGENCIES = new Set(['0x6dc1e374240d2a90ea79dfb657c9b1484e65afe6'])

export const hiddenProgram = (id: bigint | undefined) => id !== undefined && PROGRAMS.has(id.toString())
export const hiddenRound = (id: bigint) => ROUNDS.has(id.toString())
export const hiddenAgency = (a: string | undefined) => a !== undefined && AGENCIES.has(a.toLowerCase())

/** True for activity that belongs to hidden test data. */
export function hiddenActivity(args: Record<string, unknown>) {
  return hiddenProgram(args.programId as bigint | undefined) || hiddenAgency(args.agency as string | undefined)
}
