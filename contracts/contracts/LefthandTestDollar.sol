// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @title Testnet-only ERC-7984 confidential dollar with a public faucet; has no value, never deploy to mainnet.
contract LefthandTestDollar is ERC7984, ZamaMultiChainConfig {
    uint64 public constant FAUCET_MAX = 100_000 * 1e6;

    error FaucetAmountTooHigh(uint64 requested, uint64 max);

    constructor() ERC7984("Lefthand Test Dollar", "ltUSD", "") {}

    /// @notice Mints a capped test amount (6 decimals) to the caller.
    function faucet(uint64 amount) external {
        require(amount <= FAUCET_MAX, FaucetAmountTooHigh(amount, FAUCET_MAX));
        _mint(msg.sender, FHE.asEuint64(amount));
    }
}
