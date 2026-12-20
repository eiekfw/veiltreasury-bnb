"use client";

import { Cpu, Lock, CheckCircle2 } from "lucide-react";
import { formatHandle } from "@/lib/chains";
import type { FheTraceEvent } from "@/lib/demoStore";

interface FheTracePanelProps {
  events: FheTraceEvent[];
}

export function FheTracePanel({ events }: FheTracePanelProps) {
  return (
    <section
      aria-labelledby="trace-heading"
      className="rounded-xl border border-[#1F2633] bg-[#11151C] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2633] pb-3.5">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
          <h2
            id="trace-heading"
            className="font-[family-name:var(--font-display)] text-sm font-semibold text-[#F3F5F8]"
          >
            Zama FHE Coprocessor & ACL Execution Trace
          </h2>
        </div>
        <span className="font-mono text-[11px] text-[#8490A3]">
          Coprocessor 0x24f6…ce08 · Chain 97
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        {events.map((ev) => (
          <div
            key={ev.id}
            className="rounded-lg border border-[#1F2633] bg-[#0D1117] p-3.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#1B2230] px-1.5 py-0.5 font-mono text-[11px] text-[#E5B549]">
                  {ev.module}
                </span>
                <code className="font-mono text-[#F3F5F8]">{ev.operation}</code>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#8490A3]">
                <span>{ev.gasNote}</span>
                <span>·</span>
                <span className="font-mono">{ev.timestamp}</span>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {ev.fheOps.map((op) => (
                  <span
                    key={op}
                    className="rounded border border-[#5EEAD4]/20 bg-[#5EEAD4]/8 px-1.5 py-0.5 font-mono text-[11px] text-[#5EEAD4]"
                  >
                    {op}
                  </span>
                ))}
              </div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px]">
                <span className="inline-flex items-center gap-1 text-[#8490A3]">
                  <Lock className="h-3 w-3 text-[#5EEAD4]" aria-hidden="true" />
                  {formatHandle(ev.ciphertextHandle)}
                </span>
                <span className="inline-flex items-center gap-1 text-[#5EEAD4]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {ev.status}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
