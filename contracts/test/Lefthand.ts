import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

import { network } from 'hardhat';
import { type Hex, keccak256, toHex } from 'viem';

/** Canonical 128-bit household identifier: first 16 bytes of keccak256(normalized identity string). */
function idHash(identity: string): bigint {
  return BigInt(keccak256(toHex(identity.trim().toLowerCase())).slice(0, 34));
}

const usd = (n: number) => BigInt(Math.round(n * 1e6));
const CAP = usd(150);
// Live limits read from Zama's HCULimit contract on BSC testnet.
const MAX_HCU_PER_TX = 20_000_000;
const MAX_HCU_DEPTH_PER_TX = 5_000_000;

void describe('Lefthand', async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const [coordinator, agencyA, agencyB, auditor, donor, ...people] = await viem.getWalletClients();
  const publicClient = await viem.getPublicClient();

  let token: Awaited<ReturnType<typeof viem.deployContract<'LefthandTestDollar'>>>;
  let lefthand: Awaited<ReturnType<typeof viem.deployContract<'Lefthand'>>>;
  let roundId: bigint;
  let programA: bigint;
  let programB: bigint;
  let lastEnrollTx: Hex;

  async function waitFor(hash: Hex) {
    return publicClient.waitForTransactionReceipt({ hash });
  }

  async function fund(programId: bigint, amount: bigint) {
    const enc = await fhevm.helpers.encryptUint64({
      value: amount,
      contractAddress: lefthand.address,
      userAddress: donor.account.address,
    });
    await waitFor(
      await lefthand.write.fund([programId, enc.externalEuint64, enc.inputProof], { account: donor.account }),
    );
  }

  async function enroll(
    agency: (typeof people)[number],
    programId: bigint,
    recipient: Hex,
    entitlement: bigint,
    identity: string,
  ): Promise<bigint> {
    const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
      values: [
        { type: 'euint64', value: entitlement },
        { type: 'euint128', value: idHash(identity) },
      ],
      contractAddress: lefthand.address,
      userAddress: agency.account.address,
    });
    const householdId = await lefthand.read.householdCount();
    await waitFor(
      (lastEnrollTx = await lefthand.write.enroll(
        [
          programId,
          recipient,
          encryptedValues[0] as unknown as Hex,
          encryptedValues[1] as unknown as Hex,
          inputProof,
        ],
        { account: agency.account },
      )),
    );
    return householdId;
  }

  async function household(id: bigint) {
    const [programId, recipient, roundIndex, checked, status, entitlement, duplicate, payout] =
      await lefthand.read.getHousehold([id]);
    return { programId, recipient, roundIndex, checked, status, entitlement, duplicate, payout };
  }

  async function payoutAs(id: bigint, user: Hex) {
    const h = await household(id);
    return fhevm.helpers.decryptUint64({ euint64: h.payout, contractAddress: lefthand.address, userAddress: user });
  }

  async function duplicateAs(id: bigint, user: Hex) {
    const h = await household(id);
    return fhevm.helpers.decryptBool({ ebool: h.duplicate, contractAddress: lefthand.address, userAddress: user });
  }

  async function balanceOf(user: Hex) {
    return fhevm.helpers.decryptUint64({
      euint64: await token.read.confidentialBalanceOf([user]),
      contractAddress: token.address,
      userAddress: user,
    });
  }

  before(async function () {
    token = await viem.deployContract('LefthandTestDollar');
    lefthand = await viem.deployContract('Lefthand');

    await waitFor(await lefthand.write.registerAgency([agencyA.account.address, 'Agency A']));
    await waitFor(await lefthand.write.registerAgency([agencyB.account.address, 'Agency B']));
    roundId = await lefthand.read.roundCount();
    await waitFor(await lefthand.write.createRound(['Test quake, multipurpose cash, Jan 2027']));

    programA = await lefthand.read.programCount();
    await waitFor(
      await lefthand.write.createProgram(['A: MPCA', token.address, roundId, CAP, auditor.account.address], {
        account: agencyA.account,
      }),
    );
    programB = await lefthand.read.programCount();
    await waitFor(
      await lefthand.write.createProgram(['B: MPCA', token.address, roundId, CAP, auditor.account.address], {
        account: agencyB.account,
      }),
    );

    // Donor gets test dollars and lets Lefthand pull confidential transfers.
    await waitFor(await token.write.faucet([usd(10_000)], { account: donor.account }));
    const until = BigInt(Math.floor(Date.now() / 1000) + 3600 * 24 * 365);
    await waitFor(await token.write.setOperator([lefthand.address, Number(until)], { account: donor.account }));
    await fund(programA, usd(1_000));
    await fund(programB, usd(300));
  });

  void it('keeps the coordinator role and rejects unregistered agencies', async function () {
    assert.equal(
      (await lefthand.read.coordinator()).toLowerCase(),
      coordinator.account.address.toLowerCase(),
    );
    await assert.rejects(
      lefthand.write.createProgram(['rogue', token.address, roundId, CAP, auditor.account.address], {
        account: donor.account,
      }),
    );
  });

  void it('gates self-serve agencies behind the coordinator switch', async function () {
    const walkIn = people[people.length - 1];
    await assert.rejects(lefthand.write.joinAsAgency(['walk-in'], { account: walkIn.account }));
    await assert.rejects(lefthand.write.setSelfServeAgencies([true], { account: walkIn.account }));
    await waitFor(await lefthand.write.setSelfServeAgencies([true], { account: coordinator.account }));
    await waitFor(await lefthand.write.joinAsAgency(['walk-in'], { account: walkIn.account }));
    assert.equal(await lefthand.read.isAgency([walkIn.account.address]), true);
    await waitFor(await lefthand.write.setSelfServeAgencies([false], { account: coordinator.account }));
  });

  void it('funds programs with encrypted amounts visible only to agency and auditor', async function () {
    const [funded] = await lefthand.read.getProgramTotals([programA]);
    for (const user of [agencyA, auditor]) {
      const value = await fhevm.helpers.decryptUint64({
        euint64: funded,
        contractAddress: lefthand.address,
        userAddress: user.account.address,
      });
      assert.equal(value, usd(1_000));
    }
    await assert.rejects(
      fhevm.helpers.decryptUint64({ euint64: funded, contractAddress: lefthand.address, userAddress: agencyB.account.address }),
    );
  });

  void it('pays an eligible household its encrypted entitlement', async function () {
    const recipient = people[0].account.address;
    const id = await enroll(agencyA, programA, recipient, usd(120), 'NID-0001|1988-04-02');
    const h = await household(id);
    assert.equal(h.status, 2); // Settled
    assert.equal(await payoutAs(id, recipient), usd(120));
    assert.equal(await balanceOf(recipient), usd(120));
    assert.equal(await duplicateAs(id, agencyA.account.address), false);
  });

  void it('blocks the same household enrolled by a different agency, without revealing either list', async function () {
    const recipient = people[1].account.address;
    // Same identity, different formatting: normalisation makes the hash identical.
    const id = await enroll(agencyB, programB, recipient, usd(100), '  nid-0001|1988-04-02 ');
    assert.equal(await duplicateAs(id, agencyB.account.address), true);
    assert.equal(await duplicateAs(id, auditor.account.address), true);
    assert.equal(await payoutAs(id, recipient), 0n);
    assert.equal(await balanceOf(recipient), 0n);
    // Agency A cannot learn anything about agency B's household.
    await assert.rejects(duplicateAs(id, agencyA.account.address));
    await assert.rejects(payoutAs(id, agencyA.account.address));
  });

  void it('rejects entitlements above the public per-household cap', async function () {
    const recipient = people[2].account.address;
    const id = await enroll(agencyA, programA, recipient, usd(200), 'NID-0002|1979-11-30');
    assert.equal(await payoutAs(id, recipient), 0n);
    assert.equal(await duplicateAs(id, agencyA.account.address), false);
  });

  void it('never pays more than the program holds', async function () {
    // Program B holds 300; first household gets 150, second 150, third is underfunded.
    const ids = [] as bigint[];
    for (let i = 0; i < 3; i++) {
      ids.push(await enroll(agencyB, programB, people[3 + i].account.address, usd(150), `NID-B-${String(i)}`));
    }
    assert.equal(await payoutAs(ids[0], people[3].account.address), usd(150));
    assert.equal(await payoutAs(ids[1], people[4].account.address), usd(150));
    assert.equal(await payoutAs(ids[2], people[5].account.address), 0n);
  });

  void it('enforces the report cohort threshold, then publishes KMS-verified totals on-chain', async function () {
    // Program A has 2 settled households so far: below MIN_REPORT_COHORT (5).
    await assert.rejects(lefthand.write.publishReport([programA]));
    for (let i = 0; i < 3; i++) {
      await enroll(agencyA, programA, people[6 + i].account.address, usd(100 + i), `NID-A-${String(i)}`);
    }
    await waitFor(await lefthand.write.publishReport([programA], { account: donor.account }));

    const [handles] = await lefthand.read.getPendingReport([programA]);
    const { clearValues, checkSignaturesArgs } = await fhevm.client.decryptPublicValuesWithSignatures({
      encryptedValues: handles,
    });
    assert.equal(clearValues.length, 6);

    await waitFor(
      await lefthand.write.verifyReport(
        [programA, checkSignaturesArgs.abiEncodedCleartexts, checkSignaturesArgs.decryptionProof],
        { account: donor.account },
      ),
    );
    const report = await lefthand.read.getVerifiedReport([programA]);
    assert.equal(report.funded, usd(1_000));
    assert.equal(report.disbursed, usd(120) + usd(100) + usd(101) + usd(102));
    assert.equal(report.householdsPaid, 4n);
    assert.equal(report.duplicatesBlocked, 0n);
    assert.equal(report.overCapRejected, 1n);
    assert.equal(report.underfundedRejected, 0n);
    assert.equal(report.settledHouseholds, 5);

    // A second report right away would allow differencing: it must be refused.
    await assert.rejects(lefthand.write.publishReport([programA]));
  });

  void it('rejects forged report cleartexts', async function () {
    for (let i = 0; i < 5; i++) {
      await enroll(agencyA, programA, people[9 + i].account.address, usd(10), `NID-forge-${String(i)}`);
    }
    await waitFor(await lefthand.write.publishReport([programA]));
    const [handles] = await lefthand.read.getPendingReport([programA]);
    const { checkSignaturesArgs } = await fhevm.client.decryptPublicValuesWithSignatures({
      encryptedValues: handles,
    });
    const forged = ('0x' + '00'.repeat(31) + '01' + checkSignaturesArgs.abiEncodedCleartexts.slice(66)) as Hex;
    await assert.rejects(
      lefthand.write.verifyReport([programA, forged, checkSignaturesArgs.decryptionProof]),
    );
  });

  void it('continues deduplication across transactions for large rounds', async function () {
    // Fresh round so the size is known. MAX_CHECKS_PER_TX is 48: the 50th household needs a second call.
    await waitFor(await lefthand.write.createRound(['Large round']));
    const bigRound = (await lefthand.read.roundCount()) - 1n;
    await waitFor(
      await lefthand.write.createProgram(['A: large', token.address, bigRound, CAP, auditor.account.address], {
        account: agencyA.account,
      }),
    );
    const bigProgram = (await lefthand.read.programCount()) - 1n;
    await fund(bigProgram, usd(100));

    const filler = people[0].account.address;
    for (let i = 0; i < 49; i++) {
      await enroll(agencyA, bigProgram, filler, 0n, `filler-${String(i)}`);
    }
    // Index 48 runs the full 48 comparisons and settles in one tx: the heaviest enroll there is.
    const heaviest = await fhevm.computeTransactionHCU(lastEnrollTx);
    assert.ok(heaviest.globalHCU < MAX_HCU_PER_TX, `HCU ${String(heaviest.globalHCU)}`);
    assert.ok(heaviest.maxHCUDepth < MAX_HCU_DEPTH_PER_TX, `depth ${String(heaviest.maxHCUDepth)}`);
    console.log(`      heaviest enroll: ${String(heaviest.globalHCU)} HCU, depth ${String(heaviest.maxHCUDepth)}`);
    // Index 49 duplicates index 48, which only the continuation call compares (first call covers 0..47).
    const recipient = people[14].account.address;
    const id = await enroll(agencyA, bigProgram, recipient, usd(50), 'filler-48');
    let h = await household(id);
    assert.equal(h.status, 1); // Checking
    assert.equal(h.checked, 48);

    await waitFor(await lefthand.write.continueCheck([id, 48]));
    h = await household(id);
    assert.equal(h.status, 2);
    assert.equal(await duplicateAs(id, agencyA.account.address), true);
    assert.equal(await payoutAs(id, recipient), 0n);
  });
  void it('lets one wallet act as agency, auditor and recipient, which is the guided demo path', async function () {
    const judge = people[13];
    const before = await balanceOf(judge.account.address);
    await waitFor(await lefthand.write.setSelfServeAgencies([true], { account: coordinator.account }));
    await waitFor(await lefthand.write.joinAsAgency(['Judge relief'], { account: judge.account }));
    await waitFor(await lefthand.write.setSelfServeAgencies([false], { account: coordinator.account }));
    const program = await lefthand.read.programCount();
    await waitFor(
      await lefthand.write.createProgram(['Judge program', token.address, roundId, CAP, judge.account.address], {
        account: judge.account,
      }),
    );
    await fund(program, usd(200));

    const first = await enroll(judge, program, judge.account.address, usd(80), 'JUDGE-ID-1');
    assert.equal(await payoutAs(first, judge.account.address), usd(80));
    // Same person again: caught, paid an encrypted zero.
    const again = await enroll(judge, program, judge.account.address, usd(80), ' judge-id-1');
    assert.equal(await duplicateAs(again, judge.account.address), true);
    assert.equal(await payoutAs(again, judge.account.address), 0n);
    assert.equal((await balanceOf(judge.account.address)) - before, usd(80));
  });

  void it('only the program agency can enroll into a program', async function () {
    const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
      values: [
        { type: 'euint64', value: usd(10) },
        { type: 'euint128', value: idHash('NID-intruder') },
      ],
      contractAddress: lefthand.address,
      userAddress: agencyB.account.address,
    });
    await assert.rejects(
      lefthand.write.enroll(
        [programA, people[0].account.address, encryptedValues[0] as unknown as Hex, encryptedValues[1] as unknown as Hex, inputProof],
        { account: agencyB.account },
      ),
    );
  });

  void it('refuses continuation calls that are out of range or for settled households', async function () {
    await assert.rejects(lefthand.write.continueCheck([0n, 1]));
    await assert.rejects(lefthand.write.continueCheck([(await lefthand.read.householdCount()) + 5n, 1]));
  });

  void it('stops enrollment once the coordinator closes the round', async function () {
    await waitFor(await lefthand.write.createRound(['Closed round']));
    const closed = (await lefthand.read.roundCount()) - 1n;
    await waitFor(
      await lefthand.write.createProgram(['A: closing', token.address, closed, CAP, auditor.account.address], {
        account: agencyA.account,
      }),
    );
    const program = (await lefthand.read.programCount()) - 1n;
    await waitFor(await lefthand.write.closeRound([closed]));
    await assert.rejects(enroll(agencyA, program, people[0].account.address, usd(10), 'NID-late'));
    await assert.rejects(
      lefthand.write.createProgram(['A: too late', token.address, closed, CAP, auditor.account.address], {
        account: agencyA.account,
      }),
    );
  });
});
