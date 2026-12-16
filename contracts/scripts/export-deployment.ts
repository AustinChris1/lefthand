// Copies Ignition addresses for a chain into the web app config.
import { readFileSync, writeFileSync } from 'node:fs';

const chainId = process.argv[2] ?? '97';
const src = `ignition/deployments/chain-${chainId}/deployed_addresses.json`;
const out = '../web/src/deployment.json';
const addrs = JSON.parse(readFileSync(src, 'utf8')) as Record<string, string>;
// First block Ignition recorded, so the web app knows where event history starts.
const journal = readFileSync(`ignition/deployments/chain-${chainId}/journal.jsonl`, 'utf8');
const blocks = [...journal.matchAll(/"blockNumber":(\d+)/g)].map((m) => Number(m[1]));
const deployment = {
  chainId: Number(chainId),
  deployBlock: blocks.length ? Math.min(...blocks) : 0,
  lefthand: addrs['LefthandModule#Lefthand'],
  token: addrs['LefthandModule#LefthandTestDollar'],
};
writeFileSync(out, JSON.stringify(deployment, null, 2) + '\n');
console.log(`wrote ${out}`, deployment);
