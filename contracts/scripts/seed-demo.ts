// End-to-end run on BSC testnet with real FHE: funds, enrolls, dedups, publishes and verifies a report.
import { appendFileSync, readFileSync } from 'node:fs';
import { createFhevmClient, setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { bscTestnet as fhevmBsc, sepolia as fhevmSepolia } from '@fhevm/sdk/chains';
import { type Address, type Hex, createPublicClient, createWalletClient, http, keccak256, parseEther, toHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet, sepolia } from 'viem/chains';

process.loadEnvFile('.env');
const RPC = process.env.BSC_TESTNET_RPC_URL ?? 'https://bsc-testnet-rpc.publicnode.com';
const dep = JSON.parse(readFileSync('../web/src/deployment.json', 'utf8')) as { lefthand: Address; token: Address };
const lhAbi = JSON.parse(readFileSync('artifacts/contracts/Lefthand.sol/Lefthand.json', 'utf8')).abi;
const tkAbi = JSON.parse(readFileSync('artifacts/contracts/LefthandTestDollar.sol/LefthandTestDollar.json', 'utf8')).abi;

const usd = (n: number) => BigInt(n * 1e6);
const idHash = (s: string) => BigInt(keccak256(toHex(s.trim().toLowerCase())).slice(0, 34));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) });
const coordinator = privateKeyToAccount(process.env.BSC_TESTNET_PRIVATE_KEY as Hex);
// Demo wallets are saved to demo-wallets.env (gitignored) so their views can be opened later.
function fresh(label: string) {
  const pk = generatePrivateKey();
  appendFileSync('demo-wallets.env', `${label}=${pk}\n`, { mode: 0o600 });
  return privateKeyToAccount(pk);
}
const agencyB = fresh('AGENCY_B');
const auditor = fresh('AUDITOR');
const wc = (acc: typeof coordinator) => createWalletClient({ account: acc, chain: bscTestnet, transport: http(RPC) });

async function tx(acc: typeof coordinator, address: Address, abi: unknown, functionName: string, args: unknown[] = []) {
  const { request } = await pub.simulateContract({ address, abi, functionName, args, account: acc } as never);
  const hash = await wc(acc).writeContract(request as never);
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== 'success') throw new Error(`${functionName} reverted ${hash}`);
  log(`${functionName} ok`, hash, `gas ${r.gasUsed}`);
  return r;
}
const lh = (acc: typeof coordinator, fn: string, args: unknown[] = []) => tx(acc, dep.lefthand, lhAbi, fn, args);
const tk = (acc: typeof coordinator, fn: string, args: unknown[] = []) => tx(acc, dep.token, tkAbi, fn, args);
const read = (fn: string, args: unknown[] = []) => pub.readContract({ address: dep.lefthand, abi: lhAbi, functionName: fn, args } as never) as Promise<any>;

setFhevmRuntimeConfig({ wasmAssetLoadMode: 'embedded-base64', singleThread: true });
const fhe = createFhevmClient({
  publicClient: pub,
  chain: fhevmBsc,
  options: { keyVerification: { chain: fhevmSepolia, client: createPublicClient({ chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com') }) } },
});
await fhe.ready;
log('fhe client ready');

async function enc(user: Address, values: { type: 'euint64' | 'euint128'; value: bigint }[]) {
  const r = await fhe.encryptValues({ values, contractAddress: dep.lefthand, userAddress: user });
  return { handles: r.encryptedValues.map((h) => h as unknown as Hex), proof: r.inputProof as Hex };
}

async function decryptAs(acc: typeof coordinator, contract: Address, handles: Hex[]) {
  const kp = await fhe.generateTransportKeyPair();
  const now = Math.floor(Date.now() / 1000) - 60;
  const permit = await fhe.signLegacyDecryptionPermit({
    contractAddresses: [contract], startTimestamp: now, durationSeconds: 86400,
    signerAddress: acc.address, signer: { signTypedData: (d: never) => acc.signTypedData(d) } as never, transportKeyPair: kp,
  });
  const vals = await fhe.decryptValues({ encryptedValues: handles, contractAddress: contract, transportKeyPair: kp, signedPermit: permit });
  return vals.map((v) => v.value);
}

// Gas for the second agency.
const h0 = await wc(coordinator).sendTransaction({ to: agencyB.address, value: parseEther('0.01') });
await pub.waitForTransactionReceipt({ hash: h0 });
log('funded agency B', agencyB.address);

await lh(coordinator, 'joinAsAgency', ['Northside Relief']);
await lh(agencyB, 'joinAsAgency', ['Harbor Aid Network']);

const roundId = 0n;
const programA = await read('programCount');
await lh(coordinator, 'createProgram', ['Winter cash, District 4', dep.token, roundId, usd(150), auditor.address]);
const programB = programA + 1n;
await lh(agencyB, 'createProgram', ['Harbor food vouchers', dep.token, roundId, usd(150), auditor.address]);

await tk(coordinator, 'faucet', [usd(10000)]);
await tk(coordinator, 'setOperator', [dep.lefthand, Math.floor(Date.now() / 1000) + 30 * 86400]);
for (const [p, amt] of [[programA, 1000], [programB, 300]] as const) {
  const e = await enc(coordinator.address, [{ type: 'euint64', value: usd(amt) }]);
  await lh(coordinator, 'fund', [p, e.handles[0], e.proof]);
}

const recipients = Array.from({ length: 6 }, (_, i) => fresh(`RECIPIENT_${String(i)}`));
const plan = [
  { agency: coordinator, program: programA, amt: 120, id: 'NID-4471-0932' },
  { agency: coordinator, program: programA, amt: 90, id: 'NID-4471-1180' },
  { agency: coordinator, program: programA, amt: 150, id: 'NID-4471-2054' },
  { agency: coordinator, program: programA, amt: 200, id: 'NID-4471-3311' },
  { agency: coordinator, program: programA, amt: 60, id: 'NID-4471-5826' },
  { agency: agencyB, program: programB, amt: 100, id: '  nid-4471-0932 ' },
];
const firstHousehold = await read('householdCount');
for (const [i, s] of plan.entries()) {
  const e = await enc(s.agency.address, [
    { type: 'euint64', value: usd(s.amt) },
    { type: 'euint128', value: idHash(s.id) },
  ]);
  await lh(s.agency, 'enroll', [s.program, recipients[i].address, e.handles[0], e.handles[1], e.proof]);
}

const hh = await Promise.all(plan.map((_, i) => read('getHousehold', [firstHousehold + BigInt(i)])));
const payouts = await Promise.all(hh.map((h, i) => decryptAs(recipients[i], dep.lefthand, [h[7]])));
log('recipient-decrypted payouts', payouts.map((p) => Number(p[0]) / 1e6));
const dup = await decryptAs(agencyB, dep.lefthand, [hh[5][6]]);
log('agency B sees its enrollment flagged duplicate:', dup[0]);

await lh(coordinator, 'publishReport', [programA]);
const [handles] = await read('getPendingReport', [programA]);
const pd = await fhe.decryptPublicValuesWithSignatures({ encryptedValues: handles });
log('public totals', pd.clearValues.map((v) => String(v.value)));
await lh(coordinator, 'verifyReport', [programA, pd.checkSignaturesArgs.abiEncodedCleartexts, pd.checkSignaturesArgs.decryptionProof]);
const rep = await read('getVerifiedReport', [programA]);
log('verified on-chain report', rep);

const expected = [120, 90, 150, 0, 60, 0];
const got = payouts.map((p) => Number(p[0]) / 1e6);
if (JSON.stringify(got) !== JSON.stringify(expected) || dup[0] !== true) throw new Error(`mismatch ${got} dup=${dup[0]}`);
if (rep.disbursed !== usd(420) || rep.householdsPaid !== 4n || rep.overCapRejected !== 1n) throw new Error('report mismatch');
log('E2E PASS');
