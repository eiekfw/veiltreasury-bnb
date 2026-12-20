"use client";

import { Cpu, EyeOff, Lock, ShieldCheck, CheckCircle2, XCircle } from "lucide-react";
import { formatHandle } from "@/lib/chains";
import type { DemoState, PerspectiveRole } from "@/lib/demoStore";

interface BscScanXrayRailProps {
  state: DemoState;
  role: PerspectiveRole;
}

export function BscScanXrayRail({ state, role }: BscScanXrayRailProps) {
  const firstEmp = state.employees[0];
  const latestRun = state.payrollRuns[0];
  const firstOrder = state.orders[0];

  const aclRows: Array<{ label: string; allowed: boolean; detail: string }> = [
    {
      label: "Vault Reserve (euint64)",
      allowed: role === "cfo",
      detail: role === "cfo" ? "Owner ACL" : "Sealed",
    },
    {
      label: "Individual Salaries",
      allowed: role === "cfo" || role === "employee",
      detail:
        role === "cfo"
          ? "All Staff"
          : role === "employee"
          ? "Self Only"
          : role === "auditor"
          ? "Denied by Default"
          : "Encrypted",
    },
    {
      label: "Aggregate Run Totals",
      allowed: role === "cfo" || (role === "auditor" && Boolean(latestRun?.auditorGranted)),
      detail:
        role === "cfo"
          ? "Owner ACL"
          : role === "auditor"
          ? latestRun?.auditorGranted
            ? "Granted via FHE.allow"
            : "Awaiting Grant"
          : "Sealed",
    },
    {
      label: "OTC Dark Pool Depth",
      allowed: role === "cfo" || role === "employee",
      detail:
        role === "cfo"
          ? "Desk Operator"
          : role === "employee"
          ? "Own Orders Only"
          : "Zero MEV Leak",
    },
  ];

  const onChainSlots = [
    {
      slot: "Payroll._treasuryBalance",
      type: "euint64",
      handle: state.vaultBalanceHandle,
    },
    {
      slot: "Payroll._employees[alice].salary",
      type: "euint64",
      handle: firstEmp?.salaryHandle || state.vaultBalanceHandle,
    },
    {
      slot: "DarkPool._orders[0].encPrice",
      type: "euint64",
      handle: firstOrder?.priceHandle || state.vaultBalanceHandle,
    },
    {
      slot: "DarkPool._orders[0].encRemaining",
      type: "euint64",
      handle: firstOrder?.remainingHandle || state.vaultBalanceHandle,
    },
  ];

  return (
    <aside
      aria-label="Live BscScan public chain X-Ray monitor"
      className="flex flex-col gap-5 rounded-[6px] border border-[#233046] bg-[#0C121D] p-5 text-[#F1F5F9] lg:sticky lg:top-[124px]"
    >
      {/* Header */}
      <div className="border-b border-[#233046] pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <EyeOff className="h-4 w-4 text-[#E8B228]" aria-hidden="true" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium tracking-tight text-[#F8FAFC]">
              Public BscScan X-Ray
            </h2>
          </div>
          <span className="rounded-[3px] border border-[#5EEAD4]/30 bg-[#5EEAD4]/10 px-2 py-0.5 font-mono text-[11px] text-[#5EEAD4]">
            Chain 97
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
          What every public observer, competitor, and MEV bot sees on BNB Smart Chain—even while authorized keys decrypt the ledger on the left.
        </p>
      </div>

      {/* Live On-Chain Storage Slots */}
      <div>
        <div className="flex items-center justify-between text-xs font-medium text-[#CBD5E1]">
          <span>Raw Contract Ciphertext Slots</span>
          <span className="font-mono text-[11px] text-[#64748B]">0 plaintext bytes</span>
        </div>
        <div className="mt-2.5 space-y-2">
          {onChainSlots.map((item) => (
            <div
              key={item.slot}
              className="rounded-[4px] border border-[#1E2A3D] bg-[#111927] px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <code className="truncate font-mono text-[#CBD5E1]">{item.slot}</code>
                <span className="shrink-0 font-mono text-[10px] text-[#E8B228]">
                  {item.type}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-[#5EEAD4]">
                <Lock className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
                <span className="truncate">{formatHandle(item.handle)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Keyring ACL Matrix */}
      <div className="border-t border-[#233046] pt-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#CBD5E1]">
          <span>Active Keyring ACL Matrix</span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#E8B228]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>0x9Ada…ac36</span>
          </span>
        </div>

        <div className="mt-2.5 divide-y divide-[#1E2A3D] rounded-[4px] border border-[#1E2A3D] bg-[#111927]">
          {aclRows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
            >
              <span className="text-[#CBD5E1]">{row.label}</span>
              <span
                className={`inline-flex items-center gap-1 font-mono text-[11px] ${
                  row.allowed ? "text-[#5EEAD4]" : "text-[#F87171]"
                }`}
              >
                {row.allowed ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{row.detail}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Live Coprocessor Opcode Tape */}
      <div className="border-t border-[#233046] pt-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#CBD5E1]">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" />
            <span>FHE Coprocessor Tape</span>
          </span>
          <span className="font-mono text-[11px] text-[#64748B]">0x24f6…ce08</span>
        </div>

        <div className="mt-2.5 space-y-2">
          {state.trace.slice(0, 4).map((ev) => (
            <div
              key={ev.id}
              className="rounded-[4px] border border-[#1E2A3D] bg-[#111927] p-2.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-medium text-[#E8B228]">{ev.module}</span>
                <span className="font-mono text-[#64748B]">{ev.timestamp}</span>
              </div>
              <div className="mt-1 truncate font-mono text-[#F1F5F9]">{ev.operation}</div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {ev.fheOps.slice(0, 4).map((op) => (
                  <span
                    key={op}
                    className="rounded-[2px] bg-[#5EEAD4]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#5EEAD4]"
                  >
                    {op}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
