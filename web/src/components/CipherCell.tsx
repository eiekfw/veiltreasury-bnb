"use client";

import { Lock, ShieldCheck } from "lucide-react";
import { formatHandle } from "@/lib/chains";

interface CipherCellProps {
  /** Whether the currently active Keyring identity holds Zama ACL decryption permission */
  authorized: boolean;
  /** Formatted cleartext figure when authorized */
  plaintext: string;
  /** Raw 32-byte on-chain FHEVM ciphertext handle */
  handle: string;
  /** Concise archival stamp explaining why access is redacted */
  deniedReason?: string;
  /** Larger display scale for key ledger figures */
  large?: boolean;
}

export function CipherCell({
  authorized,
  plaintext,
  handle,
  deniedReason = "ACL Sealed",
  large = false,
}: CipherCellProps) {
  if (authorized) {
    return (
      <div className="inline-flex flex-col gap-0.5">
        <span
          className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[#0B1320] ${
            large ? "text-2xl font-semibold tracking-tight" : "text-sm font-semibold"
          }`}
        >
          <span>{plaintext}</span>
          <ShieldCheck
            className="h-3.5 w-3.5 shrink-0 text-[#0F766E]"
            aria-hidden="true"
          />
        </span>
        <span
          className="font-mono text-[11px] text-[#66758C]"
          title={`On-chain FHE handle: ${handle}`}
        >
          {formatHandle(handle)}
        </span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex flex-col gap-1"
      title={`Sealed on BNB Smart Chain (${handle}). Active key lacks Zama ACL permission.`}
    >
      <span
        className={`redaction-bar inline-flex items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2.5 font-mono text-[#5EEAD4] ${
          large ? "py-1.5 text-sm font-medium" : "py-1 text-[11px]"
        }`}
      >
        <Lock className="h-3 w-3 shrink-0 text-[#E8B228]" aria-hidden="true" />
        <span>{formatHandle(handle)}</span>
      </span>
      <span className="text-[11px] font-medium text-[#66758C]">
        {deniedReason}
      </span>
    </div>
  );
}
