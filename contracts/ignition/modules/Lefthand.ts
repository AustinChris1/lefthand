import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

/// Deploys the Lefthand registry and the testnet-only confidential test dollar used by the demo.
export default buildModule('LefthandModule', (m) => {
  const testDollar = m.contract('LefthandTestDollar');
  const lefthand = m.contract('Lefthand');

  return { testDollar, lefthand };
});
