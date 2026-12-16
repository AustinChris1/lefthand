// Measures enroll gas and browser-side encryption time on BSC testnet as a dedup round grows.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createFhevmClient, setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { bscTestnet as fhevmBsc, sepolia as fhevmSepolia } from '@fhevm/sdk/chains';
import { type Address, type Hex, createPublicClient, createWalletClient, http, keccak256, toHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet, sepolia } from 'viem/chains';

process.loadEnvFile('.env');
const N = Number(process.argv[2] ?? 60);
const RPC = process.env.BSC_TESTNET_RPC_URL ?? 'https://bsc-testnet-rpc.publicnode.com';
const dep = JSON.parse(readFileSync('../web/src/deployment.json', 'utf8')) as { lefthand: Address; token: Address; deployBlock: number };
const lhAbi = JSON.parse(readFileSync('artifacts/contracts/Lefthand.sol/Lefthand.json', 'utf8')).abi;
const OUT = 'benchmarks/bsc-testnet-scale.json';

const idHash = (s: string) => BigInt(keccak256(toHex(s.trim().toLowerCase())).slice(0, 34));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const me = privateKeyToAccount(process.env.BSC_TESTNET_PRIVATE_KEY as Hex);
const wallet = createWalletClient({ account: me, chain: bscTestnet, transport: http(RPC) });
const read = (fn: string, args: unknown[] = []) => pub.readContract({ address: dep.lefthand, abi: lhAbi, functionName: fn, args } as never) as Promise<any>;

async function lh(fn: string, args: unknown[]) {
  const { request } = await pub.simulateContract({ address: dep.lefthand, abi: lhAbi, functionName: fn, args, account: me } as never);
  const hash = await wallet.writeContract(request as never);
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== 'success') throw new Error(`${fn} reverted ${hash}`);
  return r;
}

setFhevmRuntimeConfig({ wasmAssetLoadMode: 'embedded-base64', singleThread: true });
const fhe = createFhevmClient({
  publicClient: pub,
  chain: fhevmBsc,
  options: { keyVerification: { chain: fhevmSepolia, client: createPublicClient({ chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com') }) } },
});
await fhe.ready;

type Row = { roundIndex: number; checks: number; settled: boolean; gasUsed: number; encryptMs: number; tx: Hex; continuation?: { gasUsed: number; tx: Hex } };
const result = {
  network: 'bsc-testnet',
  lefthand: dep.lefthand,
  maxChecksPerTx: Number(await read('MAX_CHECKS_PER_TX')),
  measuredAt: new Date().toISOString(),
  roundId: 0,
  programId: 0,
  enrolls: [] as Row[],
  other: {} as Record<string, { gasUsed: number; tx: Hex }>,
};
mkdirSync('benchmarks', { recursive: true });
const save = () => writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n');

await lh('createRound', [`Scale benchmark: ${String(N)} synthetic IDs`]);
result.roundId = Number(await read('roundCount')) - 1;
await lh('createProgram', ['Scale benchmark', dep.token, BigInt(result.roundId), 150_000_000n, '0x0000000000000000000000000000000000000000']);
result.programId = Number(await read('programCount')) - 1;
log('round', result.roundId, 'program', result.programId);

for (let i = 0; i < N; i++) {
  const t0 = Date.now();
  const enc = await fhe.encryptValues({
    values: [
      { type: 'euint64', value: 1_000_000n },
      { type: 'euint128', value: idHash(`BENCH-${String(i).padStart(4, '0')}`) },
    ],
    contractAddress: dep.lefthand,
    userAddress: me.address,
  });
  const encryptMs = Date.now() - t0;
  const recipient = privateKeyToAccount(generatePrivateKey()).address;
  const hh = BigInt(await read('householdCount'));
  const r = await lh('enroll', [BigInt(result.programId), recipient, enc.encryptedValues[0], enc.encryptedValues[1], enc.inputProof]);
  const [, , roundIndex, checked, status] = await read('getHousehold', [hh]);
  const row: Row = { roundIndex: Number(roundIndex), checks: Number(checked), settled: Number(status) === 2, gasUsed: Number(r.gasUsed), encryptMs, tx: r.transactionHash };
  if (!row.settled) {
    const c = await lh('continueCheck', [hh, result.maxChecksPerTx]);
    row.continuation = { gasUsed: Number(c.gasUsed), tx: c.transactionHash };
  }
  result.enrolls.push(row);
  save();
  log(`#${String(i)} checks ${String(row.checks)} gas ${String(row.gasUsed)}${row.continuation ? ` + ${String(row.continuation.gasUsed)}` : ''} enc ${String(encryptMs)}ms`);
}

// Gas of the other live actions, from the demo run's own transactions.
const events: Record<string, string> = { fund: 'Funded', joinAsAgency: 'AgencyRegistered', publishReport: 'ReportPublished', verifyReport: 'ReportVerified' };
const head = await pub.getBlockNumber();
for (const [name, eventName] of Object.entries(events)) {
  const event = lhAbi.find((x: { type: string; name: string }) => x.type === 'event' && x.name === eventName);
  for (let from = BigInt(dep.deployBlock); from <= head; from += 10_000n) {
    const to = from + 9_999n > head ? head : from + 9_999n;
    const logs = await pub.getLogs({ address: dep.lefthand, event, fromBlock: from, toBlock: to });
    if (logs.length) {
      const r = await pub.getTransactionReceipt({ hash: logs[0].transactionHash });
      result.other[name] = { gasUsed: Number(r.gasUsed), tx: r.transactionHash };
      break;
    }
  }
}
save();
writeFileSync('../web/src/benchmark.json', JSON.stringify(result, null, 2) + '\n');
log('done', OUT);
