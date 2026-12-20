"use client";

import { Eye, Building2, UserCheck, Scale } from "lucide-react";
import type { PerspectiveRole } from "@/lib/demoStore";

interface RolePerspectiveBarProps {
  role: PerspectiveRole;
  onChange: (role: PerspectiveRole) => void;
}

const ROLES: Array<{
  id: PerspectiveRole;
  label: string;
  keyTag: string;
  icon: typeof Eye;
}> = [
  {
    id: "public",
    label: "Public BscScan",
    keyTag: "No Key",
    icon: Eye,
  },
  {
    id: "cfo",
    label: "CFO / Treasury",
    keyTag: "Master ACL",
    icon: Building2,
  },
  {
    id: "employee",
    label: "Employee (Alice)",
    keyTag: "Self ACL",
    icon: UserCheck,
  },
  {
    id: "auditor",
    label: "External Auditor",
    keyTag: "Run Totals",
    icon: Scale,
  },
];

export function RolePerspectiveBar({ role, onChange }: RolePerspectiveBarProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="radiogroup"
      aria-label="Zama ACL decryption keyring"
    >
      {ROLES.map((item) => {
        const Icon = item.icon;
        const active = role === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.id)}
            className={`cursor-pointer inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 text-left text-xs transition-colors duration-150 ${
              active
                ? "border-[#0B1320] bg-[#0B1320] text-[#FFFFFF]"
                : "border-[#D6DDE6] bg-[#FFFFFF] text-[#465368] hover:border-[#0B1320] hover:text-[#0B1320]"
            }`}
          >
            <Icon
              className={`h-3.5 w-3.5 shrink-0 ${
                active ? "text-[#E8B228]" : "text-[#66758C]"
              }`}
              aria-hidden="true"
            />
            <span className="font-medium whitespace-nowrap">{item.label}</span>
            <span
              className={`hidden font-mono text-[10px] sm:inline ${
                active ? "text-[#5EEAD4]" : "text-[#66758C]"
              }`}
            >
              {item.keyTag}
            </span>
          </button>
        );
      })}
    </div>
  );
}
