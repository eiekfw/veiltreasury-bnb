export type PerspectiveRole = "public" | "cfo" | "employee" | "auditor";

export interface FheTraceEvent {
  id: string;
  timestamp: string;
  module: "Treasury" | "Payroll" | "DarkPool" | "ACL";
  operation: string;
  fheOps: string[];
  txHash: string;
  ciphertextHandle: string;
  gasNote: string;
  status: "Confirmed" | "ACL Granted" | "Matched" | "Branchless Zero";
}

export interface DemoEmployee {
  id: string;
  name: string;
  roleTag: string;
  wallet: string;
  salaryMicro: number;
  salaryHandle: string;
  lastPayoutMicro: number;
  lastPayoutHandle: string;
  cumulativePaidMicro: number;
  cumulativeHandle: string;
  active: boolean;
  auditorGranted: boolean;
}

export interface DemoPayrollRun {
  runId: number;
  periodLabel: string;
  activeEmployeeCount: number;
  executedAt: string;
  totalDisbursedMicro: number;
  totalHandle: string;
  solvencyPassed: boolean;
  solvencyHandle: string;
  auditorGranted: boolean;
  txHash: string;
}

export interface DemoDarkPoolOrder {
  orderId: number;
  traderLabel: string;
  traderWallet: string;
  pair: "BNB / cUSDC" | "CAKE / cUSDC";
  isBuy: boolean;
  priceMicro: number;
  priceHandle: string;
  originalQty: number;
  remainingQty: number;
  remainingHandle: string;
  active: boolean;
  createdAt: string;
}

export interface DemoDarkPoolMatch {
  matchId: number;
  buyOrderId: number;
  sellOrderId: number;
  buyerLabel: string;
  sellerLabel: string;
  pair: string;
  matched: boolean;
  fillSize: number;
  clearingPriceMicro: number;
  notionalMicro: number;
  fillHandle: string;
  clearingHandle: string;
  notionalHandle: string;
  settledViaErc7984: boolean;
  matchedAt: string;
  txHash: string;
}

export interface DemoState {
  publicUsdcWalletMicro: number;
  cfoCUsdcWalletMicro: number;
  cfoCUsdcHandle: string;
  vaultBalanceMicro: number;
  vaultBalanceHandle: string;
  operatorApproved: boolean;
  employees: DemoEmployee[];
  payrollRuns: DemoPayrollRun[];
  orders: DemoDarkPoolOrder[];
  matches: DemoDarkPoolMatch[];
  trace: FheTraceEvent[];
}

/** Deterministic-looking 32-byte Zama FHEVM ciphertext handle generator (0x... + type suffix 05 for euint64 / 00 for ebool) */
export function makeCipherHandle(seed: string, kind: "euint64" | "ebool" = "euint64"): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const chunks: string[] = [];
  for (let i = 0; i < 7; i++) {
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    chunks.push(((h1 >>> 0).toString(16)).padStart(8, "0"));
  }
  const suffix = kind === "ebool" ? "00000000" : "00000500";
  return `0x${chunks.join("")}${suffix}`;
}

export function makeTxHash(seed: string): string {
  return makeCipherHandle(`tx:${seed}:${Date.now()}`, "euint64");
}

export const ROLE_ADDRESSES = {
  cfo: "0x71C4e8a92F4d9B6C10e2A47D9a28F403bC81E042",
  employee: "0x39A8f1d4E2b5C8817A0cD319B87F542a01E4C910", // Alice Chen
  auditor: "0x94D2b7A108fC365E19a74B2cE1085D77A319F620",
} as const;

export function createInitialDemoState(): DemoState {
  return {
    publicUsdcWalletMicro: 140_000_000_000, // $140,000 USDCMock
    cfoCUsdcWalletMicro: 85_000_000_000,    // $85,000 cUSDCMock
    cfoCUsdcHandle: makeCipherHandle("cfo-wallet-85000"),
    vaultBalanceMicro: 64_500_000_000,      // $64,500 inside ConfidentialPayroll
    vaultBalanceHandle: makeCipherHandle("vault-64500"),
    operatorApproved: true,
    employees: [
      {
        id: "emp-1",
        name: "Alice Chen",
        roleTag: "Lead Protocol Engineer",
        wallet: ROLE_ADDRESSES.employee,
        salaryMicro: 9_200_000_000,
        salaryHandle: makeCipherHandle("alice-salary-9200"),
        lastPayoutMicro: 9_200_000_000,
        lastPayoutHandle: makeCipherHandle("alice-last-9200"),
        cumulativePaidMicro: 27_600_000_000,
        cumulativeHandle: makeCipherHandle("alice-cum-27600"),
        active: true,
        auditorGranted: false,
      },
      {
        id: "emp-2",
        name: "Marcus Vance",
        roleTag: "FHE Cryptography Researcher",
        wallet: "0x52B9c3A71e04F1189c6B220e91A4d33E82C77105",
        salaryMicro: 11_500_000_000,
        salaryHandle: makeCipherHandle("marcus-salary-11500"),
        lastPayoutMicro: 11_500_000_000,
        lastPayoutHandle: makeCipherHandle("marcus-last-11500"),
        cumulativePaidMicro: 34_500_000_000,
        cumulativeHandle: makeCipherHandle("marcus-cum-34500"),
        active: true,
        auditorGranted: false,
      },
      {
        id: "emp-3",
        name: "Sora Takahashi",
        roleTag: "Institutional Liquidity Lead",
        wallet: "0x88E1a09D4c31B7625f8E402aC7192D4b10F93A88",
        salaryMicro: 7_800_000_000,
        salaryHandle: makeCipherHandle("sora-salary-7800"),
        lastPayoutMicro: 7_800_000_000,
        lastPayoutHandle: makeCipherHandle("sora-last-7800"),
        cumulativePaidMicro: 23_400_000_000,
        cumulativeHandle: makeCipherHandle("sora-cum-23400"),
        active: true,
        auditorGranted: false,
      },
      {
        id: "emp-4",
        name: "Elena Rostova",
        roleTag: "Smart Contract Security Auditor",
        wallet: "0x14C7f5E80b92D4130eA76B551c209F83d6A12E44",
        salaryMicro: 8_400_000_000,
        salaryHandle: makeCipherHandle("elena-salary-8400"),
        lastPayoutMicro: 8_400_000_000,
        lastPayoutHandle: makeCipherHandle("elena-last-8400"),
        cumulativePaidMicro: 25_200_000_000,
        cumulativeHandle: makeCipherHandle("elena-cum-25200"),
        active: true,
        auditorGranted: false,
      },
    ],
    payrollRuns: [
      {
        runId: 0,
        periodLabel: "2026-12 Cycle A",
        activeEmployeeCount: 4,
        executedAt: "2026-12-15 09:00 UTC",
        totalDisbursedMicro: 36_900_000_000,
        totalHandle: makeCipherHandle("run-0-36900"),
        solvencyPassed: true,
        solvencyHandle: makeCipherHandle("run-0-solvent-true", "ebool"),
        auditorGranted: true,
        txHash: makeCipherHandle("tx-run-0"),
      },
    ],
    orders: [
      {
        orderId: 0,
        traderLabel: "VeilTreasury Desk (Buyer)",
        traderWallet: ROLE_ADDRESSES.cfo,
        pair: "BNB / cUSDC",
        isBuy: true,
        priceMicro: 632_000_000,
        priceHandle: makeCipherHandle("order-0-price-632"),
        originalQty: 40,
        remainingQty: 40,
        remainingHandle: makeCipherHandle("order-0-qty-40"),
        active: true,
        createdAt: "14:12 UTC",
      },
      {
        orderId: 1,
        traderLabel: "BNB Validator OTC (Seller)",
        traderWallet: ROLE_ADDRESSES.employee,
        pair: "BNB / cUSDC",
        isBuy: false,
        priceMicro: 618_000_000,
        priceHandle: makeCipherHandle("order-1-price-618"),
        originalQty: 25,
        remainingQty: 25,
        remainingHandle: makeCipherHandle("order-1-qty-25"),
        active: true,
        createdAt: "14:19 UTC",
      },
      {
        orderId: 2,
        traderLabel: "Apex Market Maker (Seller)",
        traderWallet: "0x66A1e4C09f82B513d7E1029a8C44F9012B3e7100",
        pair: "BNB / cUSDC",
        isBuy: false,
        priceMicro: 655_000_000,
        priceHandle: makeCipherHandle("order-2-price-655"),
        originalQty: 60,
        remainingQty: 60,
        remainingHandle: makeCipherHandle("order-2-qty-60"),
        active: true,
        createdAt: "14:24 UTC",
      },
    ],
    matches: [],
    trace: [
      {
        id: "tr-init-1",
        timestamp: "14:19:08",
        module: "DarkPool",
        operation: "submitOrder(BNB/cUSDC, SELL, euint64, euint64)",
        fheOps: ["FHE.fromExternal", "FHE.allowThis", "FHE.allow"],
        txHash: makeCipherHandle("trace-init-1"),
        ciphertextHandle: makeCipherHandle("order-1-price-618"),
        gasNote: "BSC Testnet · HCU 184k",
        status: "Confirmed",
      },
      {
        id: "tr-init-2",
        timestamp: "09:01:42",
        module: "ACL",
        operation: "grantRunAuditAccess(runId=0, auditor)",
        fheOps: ["FHE.allow(totalDisbursed, auditor)", "FHE.allow(solvency, auditor)"],
        txHash: makeCipherHandle("trace-init-2"),
        ciphertextHandle: makeCipherHandle("run-0-36900"),
        gasNote: "Selective Compliance ACL",
        status: "ACL Granted",
      },
      {
        id: "tr-init-3",
        timestamp: "09:00:11",
        module: "Payroll",
        operation: "executePayrollRun('2026-12 Cycle A')",
        fheOps: ["FHE.add", "FHE.ge", "FHE.select", "FHE.sub", "ERC7984.confidentialTransfer"],
        txHash: makeCipherHandle("trace-init-3"),
        ciphertextHandle: makeCipherHandle("run-0-36900"),
        gasNote: "4 Employees · Branchless Solvency",
        status: "Confirmed",
      },
    ],
  };
}
