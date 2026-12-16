import { formatEther } from 'viem';
import type { NewTaskActionFunction } from 'hardhat/types/tasks';

const accounts: NewTaskActionFunction = async (_args, hre) => {
  const connection = await hre.network.create();
  const publicClient = await connection.viem.getPublicClient();
  const wallets = await connection.viem.getWalletClients();
  for (const wallet of wallets) {
    const balance = await publicClient.getBalance({ address: wallet.account.address });
    console.log(`${wallet.account.address}  ${formatEther(balance)} BNB`);
  }
};

export default accounts;
