"use client";

import { useState } from "react";
import {
  ArrowRightLeft,
  ArrowDownToLine,
  ExternalLink,
  ShieldCheck,
  Cpu,
  CheckCircle2,
} from "lucide-react";
import { CipherCell } from "./CipherCell";
import {
  BSC_TESTNET_EXPLORER,
  ZAMA_BSC_TESTNET,
  VEIL_CONTRACTS,
  isDeployedAddress,
  formatAddress,
  formatUsd,
} from "@/lib/chains";
import type { DemoState, PerspectiveRole } from "@/lib/demoStore";

interface TreasuryPanelProps {
  state: DemoState;
  role: PerspectiveRole;
  mode: "sandbox" | "live";
  onShieldUsdc: (amountUsd: number) => Promise<void>;
  onDepositVault: (amountUsd: number) => Promise<void>;
  liveCUsdcHandle?: string;
  liveCUsdcClear?: string | null;
  onDecryptLiveBalance?: () => Promise<void>;
  busyAction: string | null;
}

export function TreasuryPanel({
  state,
  role,
  mode,
  onShieldUsdc,
  onDepositVault,
  liveCUsdcHandle,
  liveCUsdcClear,
  onDecryptLiveBalance,
  busyAction,
}: TreasuryPanelProps) {
  const [shieldInput, setShieldInput] = useState("20000");
  const [depositInput, setDepositInput] = useState("25000");

  const cfoAuthorized = role === "cfo";
  const activePayrollObligation = state.employees
    .filter((e) => e.active)
    .reduce((acc, e) => acc + e.salaryMicro, 0);

  const protocolDirectory = [
    {
      label: "Zama cUSDCMock (ERC-7984)",
      address: ZAMA_BSC_TESTNET.cUsdcMock,
      note: "Confidential settlement stablecoin",
    },
    {
      label: "Zama USDCMock (ERC-20)",
      address: ZAMA_BSC_TESTNET.usdcMock,
      note: "Underlying public wrapper asset",
    },
    {
      label: "FHEVM Coprocessor (BSC-97)",
      address: ZAMA_BSC_TESTNET.coprocessorContract,
      note: "Homomorphic arithmetic executor",
    },
    {
      label: "Zama ACL Contract",
      address: ZAMA_BSC_TESTNET.aclContract,
      note: "On-chain decryption permissions",
    },
    {
      label: "KMS Verifier",
      address: ZAMA_BSC_TESTNET.kmsVerifierContract,
      note: "Threshold decryption verification",
    },
    {
      label: "ConfidentialPayroll Vault",
      address: VEIL_CONTRACTS.payroll,
      note: isDeployedAddress(VEIL_CONTRACTS.payroll)
        ? "Live on BSC Testnet (Protocol 10001)"
        : "Set NEXT_PUBLIC_PAYROLL_ADDRESS after deploy",
    },
    {
      label: "ConfidentialDarkPool OTC",
      address: VEIL_CONTRACTS.darkPool,
      note: isDeployedAddress(VEIL_CONTRACTS.darkPool)
        ? "Live on BSC Testnet (ERC-7984)"
        : "Set NEXT_PUBLIC_DARKPOOL_ADDRESS after deploy",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Dossier Header */}
      <header className="border-b border-[#D6DDE6] pb-5">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium tracking-tight text-[#0B1320]">
          Treasury Vault & ERC-7984 Shielding
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465368]">
          Convert public BEP-20 stablecoins into Zama confidential ciphertexts and fund the homomorphic payroll reserve on BNB Smart Chain Testnet.
        </p>
      </header>

      {/* Hairline-divided Architectural Balance Strip (Not 4 floating rounded cards) */}
      <section
        aria-label="Treasury balances"
        className="grid divide-y divide-[#D6DDE6] rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-y-0 sm:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-[#D6DDE6]">
          <div className="flex items-center justify-between text-xs text-[#465368]">
            <span className="font-medium">Public USDCMock</span>
            <span className="rounded-[3px] border border-[#D6DDE6] bg-[#F2F4F7] px-1.5 py-0.5 font-mono text-[11px] text-[#465368]">
              ERC-20
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-[#0B1320]">
            {formatUsd(state.publicUsdcWalletMicro)}
          </p>
          <p className="mt-1 text-xs text-[#66758C]">
            Visible in plaintext on BscScan before shielding
          </p>
        </div>

        <div className="p-5 sm:border-b sm:border-[#D6DDE6]">
          <div className="flex items-center justify-between text-xs text-[#465368]">
            <span className="font-medium">Confidential cUSDC</span>
            <span className="rounded-[3px] border border-[#0F766E]/30 bg-[#EDF9F7] px-1.5 py-0.5 font-mono text-[11px] text-[#0F766E]">
              ERC-7984
            </span>
          </div>
          <div className="mt-3">
            {mode === "live" && liveCUsdcHandle ? (
              <CipherCell
                authorized={Boolean(liveCUsdcClear)}
                plaintext={liveCUsdcClear || "$0.00"}
                handle={liveCUsdcHandle}
                deniedReason="Sign EIP-712 to decrypt"
                large
              />
            ) : (
              <CipherCell
                authorized={cfoAuthorized}
                plaintext={formatUsd(state.cfoCUsdcWalletMicro)}
                handle={state.cfoCUsdcHandle}
                deniedReason={
                  role === "public" ? "Redacted on BscScan" : "CFO Master ACL Required"
                }
                large
              />
            )}
          </div>
          {mode === "live" && onDecryptLiveBalance && (
            <button
              type="button"
              onClick={onDecryptLiveBalance}
              disabled={busyAction !== null}
              className="mt-2 cursor-pointer text-xs font-semibold text-[#C48A0A] hover:underline"
            >
              {busyAction === "decrypt-bal" ? "Decrypting via KMS…" : "Decrypt live cUSDC balance"}
            </button>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-[#465368]">
            <span className="font-medium">Payroll Vault Reserve</span>
            <span className="rounded-[3px] border border-[#0B1320]/15 bg-[#F2F4F7] px-1.5 py-0.5 font-mono text-[11px] text-[#0B1320]">
              euint64
            </span>
          </div>
          <div className="mt-3">
            <CipherCell
              authorized={cfoAuthorized}
              plaintext={formatUsd(state.vaultBalanceMicro)}
              handle={state.vaultBalanceHandle}
              deniedReason={
                role === "public" ? "Hidden from explorers" : "Treasury Owner Only"
              }
              large
            />
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-[#465368]">
            <span className="font-medium">Next Cycle Obligation</span>
            <span className="rounded-[3px] border border-[#C48A0A]/30 bg-[#FEF9E7] px-1.5 py-0.5 font-mono text-[11px] text-[#9A6B06]">
              {state.employees.filter((e) => e.active).length} active
            </span>
          </div>
          <div className="mt-3">
            <CipherCell
              authorized={cfoAuthorized}
              plaintext={formatUsd(activePayrollObligation)}
              handle={state.payrollRuns[0]?.totalHandle || state.vaultBalanceHandle}
              deniedReason="Summed via FHE.add"
              large
            />
          </div>
        </div>
      </section>

      {/* Two Action Instruments */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-medium text-[#0B1320]">
                Shield USDCMock → cUSDC
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#465368]">
                Wrap public BEP-20 stablecoins into ERC-7984 encrypted balances before entering payroll or OTC execution.
              </p>
            </div>
            <ArrowRightLeft className="h-4 w-4 shrink-0 text-[#C48A0A]" aria-hidden="true" />
          </div>

          <form
            className="mt-4 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const parsed = Number(shieldInput);
              if (Number.isFinite(parsed) && parsed > 0) {
                await onShieldUsdc(parsed);
              }
            }}
          >
            <div>
              <label htmlFor="shield-amount" className="block text-xs font-medium text-[#0B1320]">
                Amount to shield (USD)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="shield-amount"
                  type="number"
                  min="1"
                  step="100"
                  value={shieldInput}
                  onChange={(e) => setShieldInput(e.target.value)}
                  className="w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 font-mono text-sm tabular-nums text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="cursor-pointer shrink-0 rounded-[4px] border border-[#0B1320] bg-[#E8B228] px-4 py-2 text-xs font-semibold text-[#0B1320] transition-colors hover:bg-[#F2C344] disabled:opacity-50"
                >
                  {busyAction === "shield" ? "Shielding…" : "Shield USDC"}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[#66758C]">
                Calls <code className="font-mono text-[#0F766E]">WrappedToken.shield()</code> on{" "}
                <code className="font-mono">{formatAddress(ZAMA_BSC_TESTNET.cUsdcMock)}</code>
              </p>
            </div>
          </form>
        </section>

        <section className="rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-medium text-[#0B1320]">
                Fund Confidential Vault
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#465368]">
                Encrypt deposit locally with WASM ZKPoK and credit vault reserves via homomorphic addition.
              </p>
            </div>
            <ArrowDownToLine className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
          </div>

          <form
            className="mt-4 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const parsed = Number(depositInput);
              if (Number.isFinite(parsed) && parsed > 0) {
                await onDepositVault(parsed);
              }
            }}
          >
            <div>
              <label htmlFor="deposit-amount" className="block text-xs font-medium text-[#0B1320]">
                Encrypted deposit (cUSDC)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="deposit-amount"
                  type="number"
                  min="1"
                  step="100"
                  value={depositInput}
                  onChange={(e) => setDepositInput(e.target.value)}
                  className="w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 font-mono text-sm tabular-nums text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="cursor-pointer shrink-0 rounded-[4px] border border-[#0B1320] bg-[#0B1320] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1B263B] disabled:opacity-50"
                >
                  {busyAction === "deposit" ? "Encrypting…" : "Encrypt & Deposit"}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[#66758C]">
                Runs <code className="font-mono text-[#0F766E]">FHE.fromExternal</code> →{" "}
                <code className="font-mono text-[#0F766E]">confidentialTransferFrom</code> →{" "}
                <code className="font-mono text-[#0F766E]">FHE.add</code>
              </p>
            </div>
          </form>
        </section>
      </div>

      {/* Verified BSC Testnet Protocol Directory */}
      <section className="rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6DDE6] pb-3.5">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-[#0B1320]">
              BNB Smart Chain Testnet Wiring
            </h2>
            <p className="text-xs text-[#465368]">
              Inherited via <code className="font-mono text-[#0F766E]">ZamaBscConfig</code> · Relayer{" "}
              <code className="font-mono text-[#0B1320]">{ZAMA_BSC_TESTNET.relayerUrl}</code>
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#0F766E]/30 bg-[#EDF9F7] px-2.5 py-1 font-mono text-[11px] font-medium text-[#0F766E]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Protocol ID {ZAMA_BSC_TESTNET.protocolId}</span>
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {protocolDirectory.map((item) => {
            const valid = isDeployedAddress(item.address);
            return (
              <div
                key={item.label}
                className="flex items-start justify-between gap-3 rounded-[4px] border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B1320]">
                    {valid ? (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                    ) : (
                      <Cpu className="h-3.5 w-3.5 shrink-0 text-[#66758C]" aria-hidden="true" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#66758C]">{item.note}</p>
                </div>
                <div className="shrink-0 text-right">
                  <code className="block font-mono text-xs font-medium text-[#0B1320]">
                    {formatAddress(item.address)}
                  </code>
                  {valid && (
                    <a
                      href={`${BSC_TESTNET_EXPLORER}/address/${item.address}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0F766E] hover:underline"
                    >
                      <span>BscScan</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
