"use client";

import { Wallet, Radio, AlertTriangle, LogOut, RefreshCw } from "lucide-react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { bscTestnet } from "wagmi/chains";
import { formatAddress } from "@/lib/chains";

interface WalletConnectBarProps {
  mode: "sandbox" | "live";
  onModeChange: (mode: "sandbox" | "live") => void;
  sdkStatus: "idle" | "ready" | "error";
}

export function WalletConnectBar({
  mode,
  onModeChange,
  sdkStatus,
}: WalletConnectBarProps) {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const wrongNetwork = isConnected && chainId !== bscTestnet.id;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Execution mode toggle */}
      <div
        className="inline-flex items-center rounded-[4px] border border-[#D6DDE6] bg-[#F2F4F7] p-0.5 text-xs"
        role="group"
        aria-label="Execution network mode"
      >
        <button
          type="button"
          onClick={() => onModeChange("sandbox")}
          className={`cursor-pointer rounded-[3px] px-2.5 py-1 font-medium transition-colors ${
            mode === "sandbox"
              ? "bg-[#FFFFFF] text-[#0B1320] shadow-xs"
              : "text-[#66758C] hover:text-[#0B1320]"
          }`}
        >
          FHE Sandbox
        </button>
        <button
          type="button"
          onClick={() => onModeChange("live")}
          className={`cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 font-medium transition-colors ${
            mode === "live"
              ? "bg-[#0B1320] text-[#5EEAD4]"
              : "text-[#66758C] hover:text-[#0B1320]"
          }`}
        >
          <Radio className="h-3 w-3" aria-hidden="true" />
          <span>BSC Testnet</span>
        </button>
      </div>

      {/* Wallet status / connect */}
      {isConnected && address ? (
        <div className="inline-flex items-center gap-1.5">
          {wrongNetwork ? (
            <button
              type="button"
              onClick={() => switchChain({ chainId: bscTestnet.id })}
              disabled={isSwitching}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#B91C1C] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSwitching ? "Switching…" : "Switch to BSC-97"}</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] px-3 py-1.5 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  sdkStatus === "ready" ? "bg-[#0F766E]" : "bg-[#C48A0A]"
                }`}
                aria-hidden="true"
              />
              <span className="font-mono font-medium text-[#0B1320]">
                {formatAddress(address)}
              </span>
              <span className="font-mono text-[11px] text-[#66758C]">97</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => disconnect()}
            aria-label="Disconnect wallet"
            title="Disconnect wallet"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] text-[#465368] hover:border-[#0B1320] hover:text-[#0B1320]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            const injectedConnector = connectors[0];
            if (injectedConnector) {
              connect({ connector: injectedConnector, chainId: bscTestnet.id });
            }
          }}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#0B1320] bg-[#E8B228] px-3.5 py-1.5 text-xs font-semibold text-[#0B1320] transition-colors hover:bg-[#F2C344] disabled:opacity-60"
        >
          {isPending ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isPending ? "Connecting…" : "Connect Wallet"}</span>
        </button>
      )}
    </div>
  );
}
