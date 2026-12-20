// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ConfidentialUSDC
 * @notice ERC-7984 Confidential Stablecoin configured for BNB Smart Chain (Testnet & Local FHEVM).
 * @dev Used for local FHEVM Hardhat testing and standalone testnet demos.
 *      On BSC Testnet (chainId 97), VeilTreasury can also directly target Zama's official
 *      cUSDCMock (0xbD875FBC6048461f703691793049Da082CeF9e78).
 */
contract ConfidentialUSDC is ZamaBscConfig, ERC7984, Ownable {
    uint64 public constant MAX_FAUCET_MINT = 1_000_000 * 1e6; // 1,000,000 cUSDC (6 decimals)

    event FaucetMinted(address indexed recipient, uint64 plaintextAmount);

    constructor() ERC7984("Confidential USDC", "cUSDC", "") Ownable(msg.sender) {}

    /**
     * @notice Mints encrypted cUSDC to a recipient for testnet/local testing.
     * @param to Recipient address.
     * @param amount Plaintext amount (6 decimals) converted to encrypted euint64 on-chain.
     */
    function mint(address to, uint64 amount) external onlyOwner returns (euint64) {
        return _mint(to, FHE.asEuint64(amount));
    }

    /**
     * @notice Public testnet faucet allowing judges and builders to mint test cUSDC.
     * @param amount Plaintext amount in base units (6 decimals), capped at MAX_FAUCET_MINT.
     */
    function faucet(uint64 amount) external returns (euint64) {
        require(amount > 0 && amount <= MAX_FAUCET_MINT, "Invalid faucet amount");
        euint64 minted = _mint(msg.sender, FHE.asEuint64(amount));
        emit FaucetMinted(msg.sender, amount);
        return minted;
    }
}
