"use client";

import { useRef, useState } from "react";
import {
  UserPlus,
  Play,
  ShieldCheck,
  KeyRound,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { CipherCell } from "./CipherCell";
import { formatAddress, formatUsd } from "@/lib/chains";
import {
  ROLE_ADDRESSES,
  type DemoState,
  type PerspectiveRole,
} from "@/lib/demoStore";

interface PayrollPanelProps {
  state: DemoState;
  role: PerspectiveRole;
  onAddEmployee: (payload: {
    name: string;
    roleTag: string;
    wallet: string;
    salaryUsd: number;
  }) => Promise<void>;
  onExecutePayroll: (periodLabel: string) => Promise<void>;
  onGrantRunAudit: (runId: number) => Promise<void>;
  onGrantEmployeeAudit: (employeeId: string) => Promise<void>;
  busyAction: string | null;
}

export function PayrollPanel({
  state,
  role,
  onAddEmployee,
  onExecutePayroll,
  onGrantRunAudit,
  onGrantEmployeeAudit,
  busyAction,
}: PayrollPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [periodLabel, setPeriodLabel] = useState("2026-12 Cycle B");
  const [empName, setEmpName] = useState("");
  const [empRole, setEmpRole] = useState("");
  const [empWallet, setEmpWallet] = useState("");
  const [empSalary, setEmpSalary] = useState("7500");

  const openModal = () => dialogRef.current?.showModal();
  const closeModal = () => dialogRef.current?.close();

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const salaryNum = Number(empSalary);
    if (!empName.trim() || !empRole.trim() || !Number.isFinite(salaryNum) || salaryNum <= 0) {
      return;
    }
    const walletClean =
      empWallet.trim() ||
      `0x${Math.random().toString(16).slice(2, 10).padEnd(40, "a7c2")}`;
    await onAddEmployee({
      name: empName.trim(),
      roleTag: empRole.trim(),
      wallet: walletClean,
      salaryUsd: salaryNum,
    });
    setEmpName("");
    setEmpRole("");
    setEmpWallet("");
    setEmpSalary("7500");
    closeModal();
  };

  return (
    <div className="space-y-6">
      {/* Editorial Dossier Header + Primary Payroll Controls */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D6DDE6] pb-5">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium tracking-tight text-[#0B1320]">
            Confidential Enterprise Payroll
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465368]">
            Salaries remain encrypted as <code className="font-mono text-[#0F766E]">euint64</code> handles.
            Each cycle sums obligations via <code className="font-mono text-[#0F766E]">FHE.add</code> and verifies vault solvency branchlessly with{" "}
            <code className="font-mono text-[#0F766E]">FHE.ge</code> + <code className="font-mono text-[#0F766E]">FHE.select</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="cycle-label" className="sr-only">
            Payroll cycle label
          </label>
          <input
            id="cycle-label"
            type="text"
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            className="w-36 rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
            placeholder="Cycle label"
          />

          <button
            type="button"
            onClick={() => onExecutePayroll(periodLabel || "Ad-hoc Cycle")}
            disabled={busyAction !== null}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#0B1320] bg-[#E8B228] px-4 py-2 text-xs font-semibold text-[#0B1320] transition-colors hover:bg-[#F2C344] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busyAction === "payroll" ? "Computing in FHE…" : "Execute Payroll Run"}</span>
          </button>

          <button
            type="button"
            onClick={openModal}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#0B1320] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#0B1320] transition-colors hover:bg-[#F2F4F7]"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>Add Employee</span>
          </button>
        </div>
      </header>

      {/* Encrypted Employee Roster Ledger */}
      <section aria-labelledby="roster-heading" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="roster-heading"
            className="font-[family-name:var(--font-display)] text-xl font-medium text-[#0B1320]"
          >
            Encrypted Compensation Roster ({state.employees.length})
          </h2>
          <span className="text-xs text-[#465368]">
            {role === "public" && "All cells redacted — public explorers read raw ciphertext slots only"}
            {role === "cfo" && "Master key active — decrypting authorized compensation ledger"}
            {role === "employee" && "Alice Chen's key unlocks her own paystub; peers remain physically redacted"}
            {role === "auditor" && "Auditor key blocked from individual salaries unless explicitly granted"}
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="roster-heading"
          className="vault-table-region"
        >
          <table className="vault-table">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col">Wallet</th>
                <th scope="col">Cycle Salary</th>
                <th scope="col">Last Payout</th>
                <th scope="col">Cumulative Paid</th>
                <th scope="col">Selective ACL</th>
              </tr>
            </thead>
            <tbody>
              {state.employees.map((emp) => {
                const isAlice =
                  emp.wallet.toLowerCase() === ROLE_ADDRESSES.employee.toLowerCase();
                const canViewSalary =
                  role === "cfo" ||
                  (role === "employee" && isAlice) ||
                  (role === "auditor" && emp.auditorGranted);

                const deniedText =
                  role === "public"
                    ? "Encrypted euint64"
                    : role === "employee"
                    ? "Peer ACL Sealed"
                    : "No Auditor Grant";

                return (
                  <tr key={emp.id}>
                    <th scope="row">
                      <div className="flex flex-col">
                        <span className="inline-flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[#0B1320]">
                          <span className="whitespace-nowrap">{emp.name}</span>
                          {isAlice && (
                            <span className="whitespace-nowrap rounded-[3px] border border-[#C48A0A]/40 bg-[#FEF9E7] px-1.5 py-0.5 text-[10px] font-semibold text-[#9A6B06]">
                              Alice Key
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-normal text-[#66758C]">
                          {emp.roleTag}
                        </span>
                      </div>
                    </th>
                    <td data-label="Wallet">
                      <code className="whitespace-nowrap font-mono text-xs text-[#465368]">
                        {formatAddress(emp.wallet)}
                      </code>
                    </td>
                    <td data-label="Cycle Salary">
                      <CipherCell
                        authorized={canViewSalary}
                        plaintext={formatUsd(emp.salaryMicro)}
                        handle={emp.salaryHandle}
                        deniedReason={deniedText}
                      />
                    </td>
                    <td data-label="Last Payout">
                      <CipherCell
                        authorized={canViewSalary}
                        plaintext={formatUsd(emp.lastPayoutMicro)}
                        handle={emp.lastPayoutHandle}
                        deniedReason={deniedText}
                      />
                    </td>
                    <td data-label="Cumulative Paid">
                      <CipherCell
                        authorized={canViewSalary}
                        plaintext={formatUsd(emp.cumulativePaidMicro)}
                        handle={emp.cumulativeHandle}
                        deniedReason={deniedText}
                      />
                    </td>
                    <td data-label="Selective ACL">
                      {emp.auditorGranted ? (
                        <span className="inline-flex items-center gap-1 rounded-[3px] border border-[#0F766E]/35 bg-[#EDF9F7] px-2 py-1 text-xs font-medium text-[#0F766E]">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Income Shared</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onGrantEmployeeAudit(emp.id)}
                          disabled={busyAction !== null}
                          className="cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] border border-[#D6DDE6] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#465368] transition-colors hover:border-[#0B1320] hover:text-[#0B1320]"
                        >
                          <KeyRound className="h-3 w-3" aria-hidden="true" />
                          <span>Share Proof</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Homomorphic Payroll Runs & Selective Compliance */}
      <section aria-labelledby="runs-heading" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="runs-heading"
            className="font-[family-name:var(--font-display)] text-xl font-medium text-[#0B1320]"
          >
            Settlement Cycles & Compliance ACL ({state.payrollRuns.length})
          </h2>
          <span className="text-xs text-[#465368]">
            Granting run access lets an auditor decrypt aggregate spend without reading individual pay
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="runs-heading"
          className="vault-table-region"
        >
          <table className="vault-table">
            <thead>
              <tr>
                <th scope="col">Cycle</th>
                <th scope="col">Headcount</th>
                <th scope="col">Aggregate Spend (euint64)</th>
                <th scope="col">Solvency Check (ebool)</th>
                <th scope="col">Auditor Disclosure</th>
              </tr>
            </thead>
            <tbody>
              {state.payrollRuns.map((run) => {
                const canDecryptRun =
                  role === "cfo" || (role === "auditor" && run.auditorGranted);

                return (
                  <tr key={run.runId}>
                    <th scope="row">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-[#0B1320]">
                          #{run.runId} · {run.periodLabel}
                        </span>
                        <span className="text-xs font-normal text-[#66758C]">
                          {run.executedAt}
                        </span>
                      </div>
                    </th>
                    <td data-label="Headcount" className="font-mono text-xs text-[#465368]">
                      {run.activeEmployeeCount} staff
                    </td>
                    <td data-label="Aggregate Spend">
                      <CipherCell
                        authorized={canDecryptRun}
                        plaintext={formatUsd(run.totalDisbursedMicro)}
                        handle={run.totalHandle}
                        deniedReason={
                          role === "auditor" ? "Await CFO ACL Grant" : "Encrypted Run Total"
                        }
                      />
                    </td>
                    <td data-label="Solvency Check">
                      {canDecryptRun ? (
                        run.solvencyPassed ? (
                          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#0F766E]/35 bg-[#EDF9F7] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Solvent (true)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#B91C1C]/35 bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#B91C1C]">
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Underfunded → Paid $0</span>
                          </span>
                        )
                      ) : (
                        <CipherCell
                          authorized={false}
                          plaintext=""
                          handle={run.solvencyHandle}
                          deniedReason="Encrypted ebool"
                        />
                      )}
                    </td>
                    <td data-label="Auditor Disclosure">
                      {run.auditorGranted ? (
                        <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C48A0A]/40 bg-[#FEF9E7] px-2.5 py-1 text-xs font-semibold text-[#9A6B06]">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Auditor ACL Active</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onGrantRunAudit(run.runId)}
                          disabled={busyAction !== null}
                          className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#0B1320] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#0B1320] transition-colors hover:bg-[#FEF9E7]"
                        >
                          <KeyRound className="h-3 w-3 text-[#C48A0A]" aria-hidden="true" />
                          <span>Grant Auditor ACL</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Native <dialog> Modal for Registering an Encrypted Employee */}
      <dialog ref={dialogRef} aria-labelledby="add-emp-title">
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#D6DDE6] pb-4">
            <div>
              <h1
                id="add-emp-title"
                className="font-[family-name:var(--font-display)] text-2xl font-medium text-[#0B1320]"
              >
                Register Encrypted Employee
              </h1>
              <p className="mt-1 text-xs text-[#465368]">
                Salary is encrypted locally as <code className="font-mono text-[#0F766E]">euint64</code> before submitting to BSC Testnet.
              </p>
            </div>
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close modal"
              className="cursor-pointer rounded-[4px] p-1 text-[#66758C] hover:bg-[#F2F4F7] hover:text-[#0B1320]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleAddSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="emp-name" className="block text-xs font-semibold text-[#0B1320]">
                Full name
              </label>
              <input
                id="emp-name"
                type="text"
                required
                autoFocus
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="e.g. Liam Patel"
                className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="emp-role" className="block text-xs font-semibold text-[#0B1320]">
                Role / department
              </label>
              <input
                id="emp-role"
                type="text"
                required
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                placeholder="e.g. Zero-Knowledge Engineer"
                className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="emp-salary" className="block text-xs font-semibold text-[#0B1320]">
                  Cycle salary (cUSDC)
                </label>
                <input
                  id="emp-salary"
                  type="number"
                  required
                  min="1"
                  step="50"
                  value={empSalary}
                  onChange={(e) => setEmpSalary(e.target.value)}
                  className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 font-mono text-sm tabular-nums text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="emp-wallet" className="block text-xs font-semibold text-[#0B1320]">
                  BSC wallet (optional)
                </label>
                <input
                  id="emp-wallet"
                  type="text"
                  value={empWallet}
                  onChange={(e) => setEmpWallet(e.target.value)}
                  placeholder="0x… (auto-generated if blank)"
                  className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#D6DDE6] pt-4">
              <button
                type="button"
                onClick={closeModal}
                className="cursor-pointer rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#465368] hover:border-[#0B1320] hover:text-[#0B1320]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction !== null}
                className="cursor-pointer rounded-[4px] border border-[#0B1320] bg-[#E8B228] px-4 py-2 text-xs font-semibold text-[#0B1320] hover:bg-[#F2C344]"
              >
                Encrypt and register employee
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
