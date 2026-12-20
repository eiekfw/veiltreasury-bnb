"use client";

import type { Address, Hex, PublicClient, WalletClient } from "viem";
import { ZamaSDK, indexedDBStorage } from "@zama-fhe/sdk";
import { bscTestnet as zamaBscTestnet } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { web } from "@zama-fhe/sdk/web";
import { ZAMA_BSC_TESTNET } from "./chains";

let cachedSdk: ZamaSDK | null = null;

/**
 * Initializes the official `@zama-fhe/sdk` client for BNB Smart Chain Testnet (Chain ID: 97).
 * Uses the built-in `bscTestnet` preset and Web Worker WASM relayer transport (`web()`).
 */
export function getOrCreateZamaSdk(params: {
  publicClient: PublicClient;
  walletClient: WalletClient;
}): ZamaSDK {
  if (cachedSdk) {
    cachedSdk.dispose();
  }

  const config = createConfig({
    chains: [zamaBscTestnet],
    publicClient: params.publicClient,
    walletClient: params.walletClient,
    relayers: {
      [zamaBscTestnet.id]: web({ offloadEncrypt: "auto" }),
    },
    storage: indexedDBStorage,
  });

  cachedSdk = new ZamaSDK(config);
  return cachedSdk;
}

/**
 * Encrypts one or more 64-bit values into Zama FHE ciphertexts + ZKPoK input proof
 * targeting a deployed VeilTreasury contract on BSC Testnet.
 */
export async function encryptUint64Batch(params: {
  sdk: ZamaSDK;
  values: bigint[];
  contractAddress: Address;
  userAddress: Address;
}): Promise<{ handles: Hex[]; inputProof: Hex }> {
  const result = await params.sdk.encrypt({
    values: params.values.map((value) => ({ value, type: "euint64" as const })),
    contractAddress: params.contractAddress,
    userAddress: params.userAddress,
  });

  return {
    handles: result.encryptedValues as Hex[],
    inputProof: result.inputProof,
  };
}

/**
 * Decrypts one or more authorized on-chain ciphertext handles using EIP-712 user decryption
 * via Zama's BSC Testnet KMS / Relayer (`https://relayer.testnet.zama.org`).
 */
export async function decryptAuthorizedHandles(params: {
  sdk: ZamaSDK;
  items: Array<{ encryptedValue: Hex; contractAddress: Address }>;
}): Promise<Record<string, bigint | boolean | string>> {
  const clearMap = await params.sdk.decryption.decryptValues(
    params.items.map((item) => ({
      encryptedValue: item.encryptedValue,
      contractAddress: item.contractAddress,
    }))
  );
  return clearMap as Record<string, bigint | boolean | string>;
}

/**
 * Reads an account's encrypted ERC-7984 cUSDC balance handle from BSC Testnet.
 */
export async function readConfidentialUsdcHandle(params: {
  sdk: ZamaSDK;
  account: Address;
}): Promise<Hex> {
  const token = params.sdk.createToken(ZAMA_BSC_TESTNET.cUsdcMock);
  const handle = await token.confidentialBalanceOf(params.account);
  return handle as Hex;
}

/**
 * Shields public ERC-20 USDCMock into confidential ERC-7984 cUSDCMock on BSC Testnet.
 */
export async function shieldUsdcToConfidential(params: {
  sdk: ZamaSDK;
  amountMicroUnits: bigint;
}) {
  const wrapped = params.sdk.createWrappedToken(ZAMA_BSC_TESTNET.cUsdcMock);
  return wrapped.shield(params.amountMicroUnits);
}
