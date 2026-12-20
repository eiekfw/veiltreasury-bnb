"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Landmark,
  Users,
  Layers,
  Shield,
  RotateCcw,
  CheckCircle2,
  Info,
  KeyRound,
} from "lucide-react";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import type { ZamaSDK } from "@zama-fhe/sdk";
import { RolePerspectiveBar } from "./RolePerspectiveBar";
import { WalletConnectBar } from "./WalletConnectBar";
import { TreasuryPanel } from "./TreasuryPanel";
import { PayrollPanel } from "./PayrollPanel";
import { DarkPoolPanel } from "./DarkPoolPanel";
import { BscScanXrayRail } from "./BscScanXrayRail";
import {
  createInitialDemoState,
  makeCipherHandle,
  makeTxHash,
  ROLE_ADDRESSES,
  type DemoState,
  type FheTraceEvent,
  type PerspectiveRole,
} from "@/lib/demoStore";
import {
  ZAMA_BSC_TESTNET,
  VEIL_CONTRACTS,
  isDeployedAddress,
  formatUsd,
} from "@/lib/chains";
import {
  CONFIDENTIAL_PAYROLL_ABI,
  CONFIDENTIAL_DARKPOOL_ABI,
} from "@/lib/contracts/abis";
import {
  getOrCreateZamaSdk,
  encryptUint64Batch,
  decryptAuthorizedHandles,
  readConfidentialUsdcHandle,
  shieldUsdcToConfidential,
} from "@/lib/zama";
import { keccak256, toBytes } from "viem";

type ActiveTab = "payroll" | "darkpool" | "treasury";

function nowTimeStr(): string {
  return new Date().toISOString().slice(11, 19);
}

export function VeilTreasuryApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("payroll");
  const [role, setRole] = useState<PerspectiveRole>("cfo");
  const [mode, setMode] = useState<"sandbox" | "live">("sandbox");
  const [state, setState] = useState<DemoState>(() => createInitialDemoState());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "info" | "success" | "warn";
    message: string;
  } | null>(null);

  const { address, chainId, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: bscTestnet.id });
  const { data: walletClient } = useWalletClient({ chainId: bscTestnet.id });
  const [sdk, setSdk] = useState<ZamaSDK | null>(null);
  const [sdkStatus, setSdkStatus] = useState<"idle" | "ready" | "error">("idle");
  const [liveCUsdcHandle, setLiveCUsdcHandle] = useState<string | undefined>();
  const [liveCUsdcClear, setLiveCUsdcClear] = useState<string | null>(null);

  useEffect(() => {
    if (!publicClient || !walletClient || mode !== "live") {
      setSdkStatus("idle");
      return;
    }

    let cancelled = false;
    try {
      const instance = getOrCreateZamaSdk({ publicClient, walletClient });
      if (!cancelled) {
        setSdk(instance);
        setSdkStatus("ready");
      }
    } catch {
      if (!cancelled) {
        setSdkStatus("error");
      }
    }

    return () => {
      cancelled = true;
    };
  }, [publicClient, walletClient, mode]);

  useEffect(() => {
    if (mode !== "live" || !sdk || !address || chainId !== bscTestnet.id) return;
    let active = true;
    readConfidentialUsdcHandle({ sdk, account: address })
      .then((handle) => {
        if (active) setLiveCUsdcHandle(handle);
      })
      .catch(() => {
        if (active) setLiveCUsdcHandle(undefined);
      });
    return () => {
      active = false;
    };
  }, [mode, sdk, address, chainId]);

  const notify = useCallback(
    (tone: "info" | "success" | "warn", message: string) => {
      setBanner({ tone, message });
    },
    []
  );

  const appendTrace = useCallback((event: FheTraceEvent) => {
    setState((prev) => ({
      ...prev,
      trace: [event, ...prev.trace].slice(0, 20),
    }));
  }, []);

  const handleShieldUsdc = async (amountUsd: number) => {
    const micro = Math.round(amountUsd * 1_000_000);
    setBusyAction("shield");
    try {
      if (mode === "live" && sdk && isConnected && chainId === bscTestnet.id) {
        await shieldUsdcToConfidential({ sdk, amountMicroUnits: BigInt(micro) });
        notify("success", `Shielded ${formatUsd(micro)} into ERC-7984 cUSDCMock on BSC Testnet.`);
      } else {
        const capped = Math.min(micro, state.publicUsdcWalletMicro);
        setState((prev) => {
          const nextCUsdc = prev.cfoCUsdcWalletMicro + capped;
          const handle = makeCipherHandle(`cfo-wallet-${nextCUsdc}-${Date.now()}`);
          return {
            ...prev,
            publicUsdcWalletMicro: prev.publicUsdcWalletMicro - capped,
            cfoCUsdcWalletMicro: nextCUsdc,
            cfoCUsdcHandle: handle,
            trace: [
              {
                id: `tr-${Date.now()}`,
                timestamp: nowTimeStr(),
                module: "Treasury",
                operation: `WrappedToken.shield(${formatUsd(capped)})`,
                fheOps: ["ERC20.transferFrom", "FHE.asEuint64", "ERC7984._mint"],
                txHash: makeTxHash(`shield-${capped}`),
                ciphertextHandle: handle,
                gasNote: "ERC-7984 Wrapper",
                status: "Confirmed",
              },
              ...prev.trace,
            ],
          };
        });
        notify("success", `Shielded ${formatUsd(capped)} into confidential cUSDC.`);
      }
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "Shield transaction failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDepositVault = async (amountUsd: number) => {
    const micro = Math.round(amountUsd * 1_000_000);
    setBusyAction("deposit");
    try {
      if (
        mode === "live" &&
        sdk &&
        walletClient &&
        address &&
        isDeployedAddress(VEIL_CONTRACTS.payroll)
      ) {
        const encrypted = await encryptUint64Batch({
          sdk,
          values: [BigInt(micro)],
          contractAddress: VEIL_CONTRACTS.payroll,
          userAddress: address,
        });
        const txHash = await walletClient.writeContract({
          address: VEIL_CONTRACTS.payroll,
          abi: CONFIDENTIAL_PAYROLL_ABI,
          functionName: "depositTreasury",
          args: [encrypted.handles[0], encrypted.inputProof],
          chain: bscTestnet,
          account: address,
        });
        appendTrace({
          id: `tr-${Date.now()}`,
          timestamp: nowTimeStr(),
          module: "Treasury",
          operation: "depositTreasury(externalEuint64, inputProof)",
          fheOps: ["FHE.fromExternal", "confidentialTransferFrom", "FHE.add"],
          txHash,
          ciphertextHandle: encrypted.handles[0],
          gasNote: "BSC Testnet Live",
          status: "Confirmed",
        });
        notify("success", `Encrypted deposit submitted to BSC Testnet (${txHash.slice(0, 10)}…).`);
      } else {
        const capped = Math.min(micro, state.cfoCUsdcWalletMicro);
        setState((prev) => {
          const nextWallet = prev.cfoCUsdcWalletMicro - capped;
          const nextVault = prev.vaultBalanceMicro + capped;
          const nextVaultHandle = makeCipherHandle(`vault-${nextVault}-${Date.now()}`);
          return {
            ...prev,
            cfoCUsdcWalletMicro: nextWallet,
            cfoCUsdcHandle: makeCipherHandle(`cfo-wallet-${nextWallet}-${Date.now()}`),
            vaultBalanceMicro: nextVault,
            vaultBalanceHandle: nextVaultHandle,
            trace: [
              {
                id: `tr-${Date.now()}`,
                timestamp: nowTimeStr(),
                module: "Treasury",
                operation: "depositTreasury(externalEuint64, inputProof)",
                fheOps: ["FHE.fromExternal", "FHE.allowTransient", "FHE.add"],
                txHash: makeTxHash(`deposit-${capped}`),
                ciphertextHandle: nextVaultHandle,
                gasNote: "Homomorphic Reserve Credit",
                status: "Confirmed",
              },
              ...prev.trace,
            ],
          };
        });
        notify("success", `Encrypted and deposited ${formatUsd(capped)} into ConfidentialPayroll vault.`);
      }
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "Deposit failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDecryptLiveBalance = async () => {
    if (!sdk || !liveCUsdcHandle) return;
    setBusyAction("decrypt-bal");
    try {
      const clear = await decryptAuthorizedHandles({
        sdk,
        items: [
          {
            encryptedValue: liveCUsdcHandle as `0x${string}`,
            contractAddress: ZAMA_BSC_TESTNET.cUsdcMock,
          },
        ],
      });
      const val = clear[liveCUsdcHandle];
      setLiveCUsdcClear(formatUsd(Number(val ?? 0n)));
      notify("success", "Decrypted live BSC Testnet cUSDC balance via Zama KMS.");
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "EIP-712 user decryption failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddEmployee = async (payload: {
    name: string;
    roleTag: string;
    wallet: string;
    salaryUsd: number;
  }) => {
    const salaryMicro = Math.round(payload.salaryUsd * 1_000_000);
    setBusyAction("add-emp");
    try {
      if (
        mode === "live" &&
        sdk &&
        walletClient &&
        address &&
        isDeployedAddress(VEIL_CONTRACTS.payroll)
      ) {
        const encrypted = await encryptUint64Batch({
          sdk,
          values: [BigInt(salaryMicro)],
          contractAddress: VEIL_CONTRACTS.payroll,
          userAddress: address,
        });
        await walletClient.writeContract({
          address: VEIL_CONTRACTS.payroll,
          abi: CONFIDENTIAL_PAYROLL_ABI,
          functionName: "addEmployee",
          args: [
            payload.wallet as `0x${string}`,
            payload.roleTag,
            encrypted.handles[0],
            encrypted.inputProof,
          ],
          chain: bscTestnet,
          account: address,
        });
      }

      const salHandle = makeCipherHandle(`sal-${payload.wallet}-${salaryMicro}-${Date.now()}`);
      setState((prev) => ({
        ...prev,
        employees: [
          ...prev.employees,
          {
            id: `emp-${Date.now()}`,
            name: payload.name,
            roleTag: payload.roleTag,
            wallet: payload.wallet,
            salaryMicro,
            salaryHandle: salHandle,
            lastPayoutMicro: 0,
            lastPayoutHandle: makeCipherHandle(`last-0-${Date.now()}`),
            cumulativePaidMicro: 0,
            cumulativeHandle: makeCipherHandle(`cum-0-${Date.now()}`),
            active: true,
            auditorGranted: false,
          },
        ],
        trace: [
          {
            id: `tr-${Date.now()}`,
            timestamp: nowTimeStr(),
            module: "Payroll",
            operation: `addEmployee(${payload.name}, euint64)`,
            fheOps: ["FHE.fromExternal", "FHE.allow(cfo)", "FHE.allow(employee)"],
            txHash: makeTxHash(`emp-${payload.name}`),
            ciphertextHandle: salHandle,
            gasNote: "Dual-Party ACL Bound",
            status: "Confirmed",
          },
          ...prev.trace,
        ],
      }));
      notify("success", `Registered ${payload.name} with encrypted euint64 salary.`);
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "Failed to register employee.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleExecutePayroll = async (periodLabel: string) => {
    setBusyAction("payroll");
    try {
      if (
        mode === "live" &&
        walletClient &&
        address &&
        isDeployedAddress(VEIL_CONTRACTS.payroll)
      ) {
        await walletClient.writeContract({
          address: VEIL_CONTRACTS.payroll,
          abi: CONFIDENTIAL_PAYROLL_ABI,
          functionName: "executePayrollRun",
          args: [periodLabel],
          chain: bscTestnet,
          account: address,
        });
      }

      const activeEmps = state.employees.filter((e) => e.active);
      const totalRequired = activeEmps.reduce((sum, e) => sum + e.salaryMicro, 0);
      const hasFunds = state.vaultBalanceMicro >= totalRequired;
      const totalRunMicro = hasFunds ? totalRequired : 0;

      setState((prev) => {
        const nextVault = hasFunds ? prev.vaultBalanceMicro - totalRequired : prev.vaultBalanceMicro;
        const nextVaultHandle = makeCipherHandle(`vault-${nextVault}-${Date.now()}`);
        const runTotalHandle = makeCipherHandle(`run-total-${totalRunMicro}-${Date.now()}`);
        const solvencyHandle = makeCipherHandle(`run-solv-${hasFunds}-${Date.now()}`, "ebool");
        const nextRunId = prev.payrollRuns.length;

        const updatedEmployees = prev.employees.map((emp) => {
          if (!emp.active) return emp;
          const payout = hasFunds ? emp.salaryMicro : 0;
          const nextCum = emp.cumulativePaidMicro + payout;
          return {
            ...emp,
            lastPayoutMicro: payout,
            lastPayoutHandle: makeCipherHandle(`payout-${emp.id}-${payout}-${Date.now()}`),
            cumulativePaidMicro: nextCum,
            cumulativeHandle: makeCipherHandle(`cum-${emp.id}-${nextCum}-${Date.now()}`),
          };
        });

        return {
          ...prev,
          vaultBalanceMicro: nextVault,
          vaultBalanceHandle: nextVaultHandle,
          employees: updatedEmployees,
          payrollRuns: [
            {
              runId: nextRunId,
              periodLabel,
              activeEmployeeCount: activeEmps.length,
              executedAt: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
              totalDisbursedMicro: totalRunMicro,
              totalHandle: runTotalHandle,
              solvencyPassed: hasFunds,
              solvencyHandle,
              auditorGranted: false,
              txHash: makeTxHash(`run-${nextRunId}`),
            },
            ...prev.payrollRuns,
          ],
          trace: [
            {
              id: `tr-${Date.now()}`,
              timestamp: nowTimeStr(),
              module: "Payroll",
              operation: `executePayrollRun('${periodLabel}')`,
              fheOps: [
                "FHE.add",
                "FHE.ge(vault, total)",
                "FHE.select",
                "FHE.sub",
                "ERC7984.confidentialTransfer",
              ],
              txHash: makeTxHash(`exec-${nextRunId}`),
              ciphertextHandle: runTotalHandle,
              gasNote: hasFunds ? `${activeEmps.length} Transfers` : "Branchless Zero",
              status: hasFunds ? "Confirmed" : "Branchless Zero",
            },
            ...prev.trace,
          ],
        };
      });

      if (hasFunds) {
        notify(
          "success",
          `Executed payroll "${periodLabel}" (${formatUsd(totalRunMicro)} settled confidentially via ERC-7984).`
        );
      } else {
        notify(
          "warn",
          "Vault reserve fell below cycle obligation — FHE.select settled $0 branchlessly without leaking vault balances."
        );
      }
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "Payroll execution failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleGrantRunAudit = async (runId: number) => {
    setBusyAction(`audit-run-${runId}`);
    try {
      setState((prev) => {
        const target = prev.payrollRuns.find((r) => r.runId === runId);
        return {
          ...prev,
          payrollRuns: prev.payrollRuns.map((r) =>
            r.runId === runId ? { ...r, auditorGranted: true } : r
          ),
          trace: [
            {
              id: `tr-${Date.now()}`,
              timestamp: nowTimeStr(),
              module: "ACL",
              operation: `grantRunAuditAccess(runId=${runId}, auditor)`,
              fheOps: ["FHE.allow(totalDisbursed, auditor)", "FHE.allow(solvency, auditor)"],
              txHash: makeTxHash(`audit-run-${runId}`),
              ciphertextHandle: target?.totalHandle || makeCipherHandle(`run-${runId}`),
              gasNote: "Individual Salaries Sealed",
              status: "ACL Granted",
            },
            ...prev.trace,
          ],
        };
      });
      notify(
        "success",
        `Granted External Auditor ACL for Run #${runId}. Switch keyring to "External Auditor" to verify aggregate-only visibility.`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleGrantEmployeeAudit = async (employeeId: string) => {
    setBusyAction(`audit-emp-${employeeId}`);
    try {
      setState((prev) => {
        const target = prev.employees.find((e) => e.id === employeeId);
        return {
          ...prev,
          employees: prev.employees.map((e) =>
            e.id === employeeId ? { ...e, auditorGranted: true } : e
          ),
          trace: [
            {
              id: `tr-${Date.now()}`,
              timestamp: nowTimeStr(),
              module: "ACL",
              operation: `grantEmployeeAuditAccess(${target?.name || "employee"}, auditor)`,
              fheOps: ["FHE.allow(salary, auditor)", "FHE.allow(cumulative, auditor)"],
              txHash: makeTxHash(`audit-emp-${employeeId}`),
              ciphertextHandle: target?.salaryHandle || makeCipherHandle(employeeId),
              gasNote: "Selective Proof-of-Income",
              status: "ACL Granted",
            },
            ...prev.trace,
          ],
        };
      });
      notify("success", "Shared selective proof-of-income ACL handle with External Auditor.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitOrder = async (payload: {
    pair: "BNB / cUSDC" | "CAKE / cUSDC";
    isBuy: boolean;
    priceUsd: number;
    quantity: number;
  }) => {
    const priceMicro = Math.round(payload.priceUsd * 1_000_000);
    setBusyAction("submit-order");
    try {
      if (
        mode === "live" &&
        sdk &&
        walletClient &&
        address &&
        isDeployedAddress(VEIL_CONTRACTS.darkPool)
      ) {
        const encrypted = await encryptUint64Batch({
          sdk,
          values: [BigInt(priceMicro), BigInt(payload.quantity)],
          contractAddress: VEIL_CONTRACTS.darkPool,
          userAddress: address,
        });
        await walletClient.writeContract({
          address: VEIL_CONTRACTS.darkPool,
          abi: CONFIDENTIAL_DARKPOOL_ABI,
          functionName: "submitOrder",
          args: [
            keccak256(toBytes(payload.pair.replace(/\s+/g, ""))),
            payload.isBuy,
            encrypted.handles[0],
            encrypted.handles[1],
            encrypted.inputProof,
          ],
          chain: bscTestnet,
          account: address,
        });
      }

      const priceHandle = makeCipherHandle(`ord-p-${priceMicro}-${Date.now()}`);
      const qtyHandle = makeCipherHandle(`ord-q-${payload.quantity}-${Date.now()}`);
      setState((prev) => {
        const orderId = prev.orders.length;
        return {
          ...prev,
          orders: [
            ...prev.orders,
            {
              orderId,
              traderLabel:
                role === "employee" ? "Alice Desk (Counterparty)" : "VeilTreasury Desk",
              traderWallet:
                role === "employee" ? ROLE_ADDRESSES.employee : ROLE_ADDRESSES.cfo,
              pair: payload.pair,
              isBuy: payload.isBuy,
              priceMicro,
              priceHandle,
              originalQty: payload.quantity,
              remainingQty: payload.quantity,
              remainingHandle: qtyHandle,
              active: true,
              createdAt: nowTimeStr() + " UTC",
            },
          ],
          trace: [
            {
              id: `tr-${Date.now()}`,
              timestamp: nowTimeStr(),
              module: "DarkPool",
              operation: `submitOrder(${payload.pair}, ${payload.isBuy ? "BUY" : "SELL"})`,
              fheOps: ["FHE.fromExternal", "FHE.allowThis", "FHE.allow"],
              txHash: makeTxHash(`order-${orderId}`),
              ciphertextHandle: priceHandle,
              gasNote: "Zero Pre-Trade MEV",
              status: "Confirmed",
            },
            ...prev.trace,
          ],
        };
      });
      notify(
        "success",
        `Posted sealed ${payload.isBuy ? "BUY" : "SELL"} order for ${payload.pair} with encrypted limit price & depth.`
      );
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "Order submission failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleMatchOrders = async (
    buyOrderId: number,
    sellOrderId: number,
    settleViaErc7984: boolean
  ) => {
    setBusyAction("match");
    try {
      if (
        mode === "live" &&
        walletClient &&
        address &&
        isDeployedAddress(VEIL_CONTRACTS.darkPool)
      ) {
        await walletClient.writeContract({
          address: VEIL_CONTRACTS.darkPool,
          abi: CONFIDENTIAL_DARKPOOL_ABI,
          functionName: "matchOrders",
          args: [BigInt(buyOrderId), BigInt(sellOrderId), settleViaErc7984],
          chain: bscTestnet,
          account: address,
        });
      }

      const buy = state.orders.find((o) => o.orderId === buyOrderId);
      const sell = state.orders.find((o) => o.orderId === sellOrderId);
      if (!buy || !sell) return;

      const crossed =
        buy.priceMicro >= sell.priceMicro &&
        buy.remainingQty > 0 &&
        sell.remainingQty > 0;
      const fillSize = crossed ? Math.min(buy.remainingQty, sell.remainingQty) : 0;
      const clearingPriceMicro = crossed
        ? Math.floor((buy.priceMicro + sell.priceMicro) / 2)
        : 0;
      const notionalMicro = fillSize * clearingPriceMicro;

      const fillSummary = crossed
        ? `Matched ${fillSize} units at midpoint ${formatUsd(clearingPriceMicro)} (${formatUsd(notionalMicro)} notional settled).`
        : "Limit prices did not cross — branchless zero-fill recorded without leaking spreads.";

      setState((prev) => {
        const matchId = prev.matches.length;
        const fillHandle = makeCipherHandle(`fill-${matchId}-${fillSize}-${Date.now()}`);
        const clearingHandle = makeCipherHandle(`clear-${matchId}-${clearingPriceMicro}-${Date.now()}`);
        const notionalHandle = makeCipherHandle(`notional-${matchId}-${notionalMicro}-${Date.now()}`);

        const nextOrders = prev.orders.map((o) => {
          if (o.orderId === buyOrderId) {
            const rem = o.remainingQty - fillSize;
            return {
              ...o,
              remainingQty: rem,
              remainingHandle: makeCipherHandle(`rem-b-${o.orderId}-${rem}-${Date.now()}`),
            };
          }
          if (o.orderId === sellOrderId) {
            const rem = o.remainingQty - fillSize;
            return {
              ...o,
              remainingQty: rem,
              remainingHandle: makeCipherHandle(`rem-s-${o.orderId}-${rem}-${Date.now()}`),
            };
          }
          return o;
        });

        const nextCUsdcWallet =
          crossed && settleViaErc7984
            ? Math.max(0, prev.cfoCUsdcWalletMicro - notionalMicro)
            : prev.cfoCUsdcWalletMicro;

        return {
          ...prev,
          cfoCUsdcWalletMicro: nextCUsdcWallet,
          cfoCUsdcHandle: makeCipherHandle(`cfo-wallet-${nextCUsdcWallet}-${Date.now()}`),
          orders: nextOrders,
          matches: [
            {
              matchId,
              buyOrderId,
              sellOrderId,
              buyerLabel: buy.traderLabel,
              sellerLabel: sell.traderLabel,
              pair: buy.pair,
              matched: crossed,
              fillSize,
              clearingPriceMicro,
              notionalMicro,
              fillHandle,
              clearingHandle,
              notionalHandle,
              settledViaErc7984: crossed && settleViaErc7984,
              matchedAt: nowTimeStr() + " UTC",
              txHash: makeTxHash(`match-${matchId}`),
            },
            ...prev.matches,
          ],
          trace: [
            {
              id: `tr-${Date.now()}`,
              timestamp: nowTimeStr(),
              module: "DarkPool",
              operation: `matchOrders(buy=#${buyOrderId}, sell=#${sellOrderId})`,
              fheOps: [
                "FHE.ge",
                "FHE.min",
                "FHE.shr(1)",
                "FHE.mul",
                "FHE.sub",
                ...(settleViaErc7984 ? ["ERC7984.transferFrom"] : []),
              ],
              txHash: makeTxHash(`match-tr-${matchId}`),
              ciphertextHandle: notionalHandle,
              gasNote: crossed ? "Midpoint Cleared" : "Branchless Zero",
              status: crossed ? "Matched" : "Branchless Zero",
            },
            ...prev.trace,
          ],
        };
      });

      notify(crossed ? "success" : "info", fillSummary);
    } catch (err) {
      notify("warn", err instanceof Error ? err.message : "Dark pool match failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    count?: number;
    icon: typeof Landmark;
  }> = [
    { id: "payroll", label: "Confidential Payroll", count: state.employees.length, icon: Users },
    { id: "darkpool", label: "OTC Dark Pool", count: state.orders.length, icon: Layers },
    { id: "treasury", label: "Treasury & Shielding", icon: Landmark },
  ];

  return (
    <div className="min-h-screen bg-[#F2F4F7] text-[#0B1320]">
      {/* Architectural Swiss Masthead (Replaces generic SaaS left sidebar) */}
      <header className="sticky top-0 z-20 border-b border-[#D6DDE6] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5">
          {/* Brand Crest + Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2.5 py-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#0B1320] text-[#E8B228]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <div className="font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight text-[#0B1320]">
                  VeilTreasury
                </div>
                <div className="font-mono text-[10px] text-[#66758C]">
                  Zama FHEVM · BNB Chain
                </div>
              </div>
            </div>

            <nav aria-label="Dossier modules" className="flex items-center gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-selected={selected}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setBanner(null);
                    }}
                    className={`masthead-tab cursor-pointer inline-flex items-center gap-2 px-3 py-4 text-xs font-semibold ${
                      selected
                        ? "text-[#0B1320]"
                        : "text-[#66758C] hover:text-[#0B1320]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        selected ? "text-[#C48A0A]" : "text-[#66758C]"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="rounded-[3px] bg-[#F2F4F7] px-1.5 py-0.5 font-mono text-[10px] text-[#465368]">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Network Mode + Wallet */}
          <div className="py-2">
            <WalletConnectBar
              mode={mode}
              onModeChange={setMode}
              sdkStatus={sdkStatus}
            />
          </div>
        </div>

        {/* Optical Keyring Strip — Swiss Security-Print Micro-Grid Band */}
        <div className="security-paper-grid border-t border-[#D6DDE6]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1320]">
                <KeyRound className="h-3.5 w-3.5 text-[#C48A0A]" aria-hidden="true" />
                <span>Decryption Keyring:</span>
              </span>
              <RolePerspectiveBar role={role} onChange={setRole} />
            </div>

            <button
              type="button"
              onClick={() => {
                setState(createInitialDemoState());
                notify("info", "Restored initial Swiss dossier snapshot.");
              }}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#465368] hover:border-[#0B1320] hover:text-[#0B1320]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset Snapshot</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Asymmetric Split Stage: 66% Bond-Paper Ledger + 34% Obsidian BscScan X-Ray */}
      <main className="mx-auto max-w-[1440px] px-5 py-7">
        {banner && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-5 flex items-center justify-between gap-3 rounded-[4px] border px-4 py-2.5 text-xs font-medium ${
              banner.tone === "success"
                ? "border-[#0F766E]/40 bg-[#EDF9F7] text-[#0F766E]"
                : banner.tone === "warn"
                ? "border-[#C48A0A]/50 bg-[#FEF9E7] text-[#9A6B06]"
                : "border-[#B8C4D4] bg-[#FFFFFF] text-[#0B1320]"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {banner.tone === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{banner.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="cursor-pointer text-[11px] underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px]">
          {/* Left: Authorized Institutional Dossier on Archival Security Paper */}
          <div className="min-w-0">
            {activeTab === "payroll" && (
              <PayrollPanel
                state={state}
                role={role}
                onAddEmployee={handleAddEmployee}
                onExecutePayroll={handleExecutePayroll}
                onGrantRunAudit={handleGrantRunAudit}
                onGrantEmployeeAudit={handleGrantEmployeeAudit}
                busyAction={busyAction}
              />
            )}

            {activeTab === "darkpool" && (
              <DarkPoolPanel
                state={state}
                role={role}
                onSubmitOrder={handleSubmitOrder}
                onMatchOrders={handleMatchOrders}
                busyAction={busyAction}
              />
            )}

            {activeTab === "treasury" && (
              <TreasuryPanel
                state={state}
                role={role}
                mode={mode}
                onShieldUsdc={handleShieldUsdc}
                onDepositVault={handleDepositVault}
                liveCUsdcHandle={liveCUsdcHandle}
                liveCUsdcClear={liveCUsdcClear}
                onDecryptLiveBalance={handleDecryptLiveBalance}
                busyAction={busyAction}
              />
            )}
          </div>

          {/* Right: Permanent Obsidian Public BscScan X-Ray Monitor */}
          <BscScanXrayRail state={state} role={role} />
        </div>
      </main>
    </div>
  );
}
