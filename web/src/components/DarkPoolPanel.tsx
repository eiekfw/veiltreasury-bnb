"use client";

import { useRef, useState } from "react";
import { Plus, Shuffle, Lock, X, CheckCircle2, Ban } from "lucide-react";
import { CipherCell } from "./CipherCell";
import { formatAddress, formatUsd } from "@/lib/chains";
import {
  ROLE_ADDRESSES,
  type DemoState,
  type PerspectiveRole,
} from "@/lib/demoStore";

interface DarkPoolPanelProps {
  state: DemoState;
  role: PerspectiveRole;
  onSubmitOrder: (payload: {
    pair: "BNB / cUSDC" | "CAKE / cUSDC";
    isBuy: boolean;
    priceUsd: number;
    quantity: number;
  }) => Promise<void>;
  onMatchOrders: (
    buyOrderId: number,
    sellOrderId: number,
    settleViaErc7984: boolean
  ) => Promise<void>;
  busyAction: string | null;
}

export function DarkPoolPanel({
  state,
  role,
  onSubmitOrder,
  onMatchOrders,
  busyAction,
}: DarkPoolPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const buyOrders = state.orders.filter((o) => o.isBuy && o.active);
  const sellOrders = state.orders.filter((o) => !o.isBuy && o.active);

  const [selectedBuy, setSelectedBuy] = useState<number>(buyOrders[0]?.orderId ?? 0);
  const [selectedSell, setSelectedSell] = useState<number>(sellOrders[0]?.orderId ?? 1);
  const [settleErc7984, setSettleErc7984] = useState(true);

  const [orderSide, setOrderSide] = useState<"buy" | "sell">("buy");
  const [orderPair, setOrderPair] = useState<"BNB / cUSDC" | "CAKE / cUSDC">("BNB / cUSDC");
  const [orderPrice, setOrderPrice] = useState("630");
  const [orderQty, setOrderQty] = useState("20");

  const openModal = () => dialogRef.current?.showModal();
  const closeModal = () => dialogRef.current?.close();

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(orderPrice);
    const q = Number(orderQty);
    if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(q) || q <= 0) return;

    await onSubmitOrder({
      pair: orderPair,
      isBuy: orderSide === "buy",
      priceUsd: p,
      quantity: Math.round(q),
    });
    closeModal();
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D6DDE6] pb-5">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium tracking-tight text-[#0B1320]">
            Sealed-Bid OTC Dark Pool
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465368]">
            Rebalance institutional BNB blocks into <code className="font-mono text-[#0F766E]">cUSDC</code> with zero MEV leakage.
            Matching evaluates <code className="font-mono text-[#0F766E]">FHE.ge</code> and clears at midpoint{" "}
            <code className="font-mono text-[#0F766E]">(buy + sell) &gt;&gt; 1</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-[4px] border border-[#0B1320] bg-[#E8B228] px-4 py-2 text-xs font-semibold text-[#0B1320] transition-colors hover:bg-[#F2C344]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Submit Sealed Order</span>
        </button>
      </header>

      {/* Homomorphic Matching Engine Strip */}
      <section className="rounded-[4px] border border-[#D6DDE6] bg-[#FFFFFF] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-[#0B1320]">
              Homomorphic Order Matcher
            </h2>
            <p className="mt-0.5 text-xs text-[#465368]">
              Select a sealed Buy and Sell ticket. Non-crossing spreads settle branchlessly as zero-fill.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0B1320]">
            <input
              type="checkbox"
              checked={settleErc7984}
              onChange={(e) => setSettleErc7984(e.target.checked)}
              className="h-4 w-4 accent-[#0B1320]"
            />
            <span>Atomic ERC-7984 cUSDC settlement</span>
          </label>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <div>
            <label htmlFor="match-buy" className="block text-xs font-medium text-[#465368]">
              Sealed Buy Order
            </label>
            <select
              id="match-buy"
              value={selectedBuy}
              onChange={(e) => setSelectedBuy(Number(e.target.value))}
              className="mt-1 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
            >
              {buyOrders.map((o) => (
                <option key={o.orderId} value={o.orderId}>
                  Order #{o.orderId} · {o.traderLabel} ({o.pair})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-sell" className="block text-xs font-medium text-[#465368]">
              Sealed Sell Order
            </label>
            <select
              id="match-sell"
              value={selectedSell}
              onChange={(e) => setSelectedSell(Number(e.target.value))}
              className="mt-1 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
            >
              {sellOrders.map((o) => (
                <option key={o.orderId} value={o.orderId}>
                  Order #{o.orderId} · {o.traderLabel} ({o.pair})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={busyAction !== null || buyOrders.length === 0 || sellOrders.length === 0}
              onClick={() => onMatchOrders(selectedBuy, selectedSell, settleErc7984)}
              className="cursor-pointer inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#0B1320] bg-[#0B1320] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1B263B] disabled:opacity-50 md:w-auto"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" />
              <span>{busyAction === "match" ? "Evaluating FHE.ge…" : "Run Homomorphic Match"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Active Sealed Orderbook */}
      <section aria-labelledby="orders-heading" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="orders-heading"
            className="font-[family-name:var(--font-display)] text-xl font-medium text-[#0B1320]"
          >
            Encrypted Orderbook ({state.orders.length})
          </h2>
          <span className="text-xs text-[#465368]">
            Limit price and residual depth stay encrypted on-chain even after partial fills
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="orders-heading"
          className="vault-table-region"
        >
          <table className="vault-table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Side / Pair</th>
                <th scope="col">Limit Price (euint64)</th>
                <th scope="col">Remaining Size (euint64)</th>
                <th scope="col">Counterparty</th>
              </tr>
            </thead>
            <tbody>
              {state.orders.map((order) => {
                const isOwnOrder =
                  (role === "cfo" &&
                    order.traderWallet.toLowerCase() === ROLE_ADDRESSES.cfo.toLowerCase()) ||
                  (role === "employee" &&
                    order.traderWallet.toLowerCase() === ROLE_ADDRESSES.employee.toLowerCase());
                const canDecrypt = role === "cfo" || isOwnOrder;

                return (
                  <tr key={order.orderId}>
                    <th scope="row">
                      <div className="flex flex-col">
                        <span className="font-mono text-xs font-semibold text-[#0B1320]">
                          #{order.orderId}
                        </span>
                        <span className="text-[11px] font-normal text-[#66758C]">
                          {order.createdAt}
                        </span>
                      </div>
                    </th>
                    <td data-label="Side / Pair">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`rounded-[3px] border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            order.isBuy
                              ? "border-[#0F766E]/35 bg-[#EDF9F7] text-[#0F766E]"
                              : "border-[#B91C1C]/35 bg-[#FEF2F2] text-[#B91C1C]"
                          }`}
                        >
                          {order.isBuy ? "BUY" : "SELL"}
                        </span>
                        <span className="text-xs font-medium text-[#0B1320]">{order.pair}</span>
                      </div>
                    </td>
                    <td data-label="Limit Price">
                      <CipherCell
                        authorized={canDecrypt}
                        plaintext={formatUsd(order.priceMicro)}
                        handle={order.priceHandle}
                        deniedReason="Sealed Limit Price"
                      />
                    </td>
                    <td data-label="Remaining Size">
                      <CipherCell
                        authorized={canDecrypt}
                        plaintext={`${order.remainingQty} / ${order.originalQty} units`}
                        handle={order.remainingHandle}
                        deniedReason="Hidden Order Depth"
                      />
                    </td>
                    <td data-label="Counterparty">
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-[#0B1320]">
                          {order.traderLabel}
                        </span>
                        <code className="font-mono text-[11px] text-[#66758C]">
                          {formatAddress(order.traderWallet)}
                        </code>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Homomorphic Match Receipts */}
      <section aria-labelledby="matches-heading" className="space-y-2.5">
        <h2
          id="matches-heading"
          className="font-[family-name:var(--font-display)] text-xl font-medium text-[#0B1320]"
        >
          Homomorphic Match Receipts ({state.matches.length})
        </h2>

        {state.matches.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-[#B8C4D4] bg-[#FFFFFF] px-6 py-7 text-center">
            <p className="text-sm font-medium text-[#0B1320]">
              No dark pool matches recorded yet.
            </p>
            <p className="mt-1 text-xs text-[#465368]">
              Match Order #0 (Buy $632 × 40) against Order #1 (Sell $618 × 25) to clear 25 units at midpoint $625, or pair with Order #2 (Sell $655) to test branchless zero-fill.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="matches-heading"
            className="vault-table-region"
          >
            <table className="vault-table">
              <thead>
                <tr>
                  <th scope="col">Match</th>
                  <th scope="col">Outcome (ebool)</th>
                  <th scope="col">Fill Size</th>
                  <th scope="col">Midpoint Price</th>
                  <th scope="col">Notional Settled</th>
                </tr>
              </thead>
              <tbody>
                {state.matches.map((m) => {
                  const canViewReceipt = role === "cfo" || role === "employee";
                  return (
                    <tr key={m.matchId}>
                      <th scope="row">
                        <div className="flex flex-col">
                          <span className="font-mono text-xs font-semibold text-[#0B1320]">
                            #{m.matchId} (Buy #{m.buyOrderId} × Sell #{m.sellOrderId})
                          </span>
                          <span className="text-[11px] font-normal text-[#66758C]">
                            {m.matchedAt} · {m.settledViaErc7984 ? "ERC-7984 Settled" : "Receipt Only"}
                          </span>
                        </div>
                      </th>
                      <td data-label="Outcome">
                        {canViewReceipt ? (
                          m.matched ? (
                            <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#0F766E]/35 bg-[#EDF9F7] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Crossed & Filled</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C48A0A]/40 bg-[#FEF9E7] px-2.5 py-1 text-xs font-semibold text-[#9A6B06]">
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>No Cross → Zero Fill</span>
                            </span>
                          )
                        ) : (
                          <span className="redaction-bar inline-flex items-center gap-1 rounded-[3px] px-2 py-1 font-mono text-[11px] text-[#5EEAD4]">
                            <Lock className="h-3 w-3 text-[#E8B228]" aria-hidden="true" />
                            <span>Encrypted ebool</span>
                          </span>
                        )}
                      </td>
                      <td data-label="Fill Size">
                        <CipherCell
                          authorized={canViewReceipt}
                          plaintext={`${m.fillSize} units`}
                          handle={m.fillHandle}
                          deniedReason="Counterparties Only"
                        />
                      </td>
                      <td data-label="Midpoint Price">
                        <CipherCell
                          authorized={canViewReceipt}
                          plaintext={formatUsd(m.clearingPriceMicro)}
                          handle={m.clearingHandle}
                          deniedReason="Hidden Clearing Price"
                        />
                      </td>
                      <td data-label="Notional Settled">
                        <CipherCell
                          authorized={canViewReceipt}
                          plaintext={formatUsd(m.notionalMicro)}
                          handle={m.notionalHandle}
                          deniedReason="Hidden Notional"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Native <dialog> Modal for Sealed Order */}
      <dialog ref={dialogRef} aria-labelledby="new-order-title">
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#D6DDE6] pb-4">
            <div>
              <h1
                id="new-order-title"
                className="font-[family-name:var(--font-display)] text-2xl font-medium text-[#0B1320]"
              >
                Submit Sealed OTC Order
              </h1>
              <p className="mt-1 text-xs text-[#465368]">
                Limit price and quantity are batch-encrypted into a single ZKPoK input proof.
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

          <form onSubmit={handleOrderSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrderSide("buy")}
                className={`cursor-pointer rounded-[4px] border py-2 text-xs font-semibold transition-colors ${
                  orderSide === "buy"
                    ? "border-[#0F766E] bg-[#EDF9F7] text-[#0F766E]"
                    : "border-[#D6DDE6] bg-[#FFFFFF] text-[#465368]"
                }`}
              >
                Sealed BUY
              </button>
              <button
                type="button"
                onClick={() => setOrderSide("sell")}
                className={`cursor-pointer rounded-[4px] border py-2 text-xs font-semibold transition-colors ${
                  orderSide === "sell"
                    ? "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]"
                    : "border-[#D6DDE6] bg-[#FFFFFF] text-[#465368]"
                }`}
              >
                Sealed SELL
              </button>
            </div>

            <div>
              <label htmlFor="order-pair" className="block text-xs font-semibold text-[#0B1320]">
                OTC pair
              </label>
              <select
                id="order-pair"
                value={orderPair}
                onChange={(e) =>
                  setOrderPair(e.target.value as "BNB / cUSDC" | "CAKE / cUSDC")
                }
                className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
              >
                <option value="BNB / cUSDC">BNB / cUSDC</option>
                <option value="CAKE / cUSDC">CAKE / cUSDC</option>
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="order-price" className="block text-xs font-semibold text-[#0B1320]">
                  Encrypted limit price (USD)
                </label>
                <input
                  id="order-price"
                  type="number"
                  required
                  autoFocus
                  min="1"
                  step="1"
                  value={orderPrice}
                  onChange={(e) => setOrderPrice(e.target.value)}
                  className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 font-mono text-sm tabular-nums text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="order-qty" className="block text-xs font-semibold text-[#0B1320]">
                  Encrypted quantity (units)
                </label>
                <input
                  id="order-qty"
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  className="mt-1.5 w-full rounded-[4px] border border-[#B8C4D4] bg-[#FFFFFF] px-3 py-2 font-mono text-sm tabular-nums text-[#0B1320] focus:border-[#0B1320] focus:outline-none"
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
                Encrypt and post order
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
