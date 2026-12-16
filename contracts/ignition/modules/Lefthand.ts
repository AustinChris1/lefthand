import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

export default buildModule('LefthandModule', (m) => {
  const testDollar = m.contract('LefthandTestDollar');
  const lefthand = m.contract('Lefthand');
  const round = m.call(lefthand, 'createRound', [m.getParameter('roundName', 'Demo round: winter cash assistance')]);
  // Testnet only: lets judges act as an agency without waiting for the coordinator.
  m.call(lefthand, 'setSelfServeAgencies', [m.getParameter('selfServe', true)], { after: [round] });
  return { testDollar, lefthand };
});
