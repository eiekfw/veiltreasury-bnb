import type { Address } from "viem";

export const BSC_TESTNET_CHAIN_ID = 97 as const;

export const BSC_TESTNET_RPC_URL =
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC ||
  "https://data-seed-prebsc-1-s1.binance.org:8545";

export const BSC_TESTNET_EXPLORER = "https://testnet.bscscan.com";

/**
 * Official Zama FHEVM Protocol Infrastructure & Confidential Token Contracts
 * deployed on BNB Smart Chain Testnet (Chain ID: 97).
 */
export const ZAMA_BSC_TESTNET = {
  chainId: BSC_TESTNET_CHAIN_ID,
  protocolId: 10001,
  relayerUrl: "https://relayer.testnet.zama.org",
  aclContract: "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36" as Address,
  coprocessorContract: "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08" as Address,
  kmsVerifierContract: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB" as Address,
  wrappersRegistry: "0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43" as Address,
  cUsdcMock: (process.env.NEXT_PUBLIC_CUSDC_ADDRESS ||
    "0xbD875FBC6048461f703691793049Da082CeF9e78") as Address,
  usdcMock: (process.env.NEXT_PUBLIC_USDC_ADDRESS ||
    "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC") as Address,
} as const;

/**
 * VeilTreasury live deployed contract addresses on BNB Smart Chain Testnet (Chain ID: 97).
 */
export const VEIL_CONTRACTS = {
  payroll: (process.env.NEXT_PUBLIC_PAYROLL_ADDRESS ||
    "0xAD1cE57C97b3291b4241f1bF687146e2c7901C8d") as Address,
  darkPool: (process.env.NEXT_PUBLIC_DARKPOOL_ADDRESS ||
    "0x13FcD24bdcD8aFA4039385E370Df8bFFc28eBF9F") as Address,
} as const;

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

export function isDeployedAddress(addr: Address): boolean {
  return addr.toLowerCase() !== ZERO_ADDRESS;
}

export function formatAddress(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatHandle(handle: string): string {
  if (!handle || handle.length < 18) return handle;
  return `${handle.slice(0, 10)}…${handle.slice(-6)}`;
}

export function formatUsd(microUnits: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(microUnits / 1_000_000);
}
