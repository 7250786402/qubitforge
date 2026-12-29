"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import {
  Button,
  Card,
  CopyButton,
  ErrorState,
  OriginBadge,
  Skeleton,
} from "@/components/ui/primitives";
import { useStore } from "@/components/providers/StoreProvider";
import { getExplorerAddressUrl, getExplorerBlockUrl, getExplorerTxUrl } from "@/lib/qms/constants";
import {
  formatInteger,
  formatQms,
  formatTimestamp,
  shortenAddress,
  shortenHash,
  weiToQms,
} from "@/lib/qms/format";
import type { QmsBlockDetailPayload, QmsTxSummary } from "@/lib/qms/types";

export function BlockDetailView({ identifier }: { identifier: string }) {
  const { isBookmarked, toggleBookmark } = useStore();
  const [data, setData] = useState<QmsBlockDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"overview" | "withdrawals" | "transactions">("overview");
  const [txs, setTxs] = useState<QmsTxSummary[] | null>(null);
  const [txLoading, setTxLoading] = useState(false);

  const loadDetail = useCallback(
    async (refresh = false) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/qms/blocks/${encodeURIComponent(identifier)}${refresh ? "?refresh=1" : ""}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(`Block lookup failed (HTTP ${res.status})`);
        const json = (await res.json()) as QmsBlockDetailPayload;
        setData(json);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load block");
      } finally {
        setLoading(false);
      }
    },
    [identifier]
  );

  useEffect(() => {
    loadDetail(false);
  }, [loadDetail]);

  const loadTransactions = useCallback(async () => {
    if (txs !== null || txLoading) return;
    setTxLoading(true);
    try {
      const res = await fetch(`/api/qms/blocks/${encodeURIComponent(identifier)}/transactions`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const json = (await res.json()) as { transactions: QmsTxSummary[] };
      setTxs(json.transactions);
    } catch {
      setTxs([]);
    } finally {
      setTxLoading(false);
    }
  }, [identifier, txs, txLoading]);

  const handleTabChange = (tab: typeof activeTab) => {
    setActiveTab(tab);
    if (tab === "transactions") loadTransactions();
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-44" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link href="/explorer" className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-deep hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to PoUW Explorer
        </Link>
        <ErrorState message={error} onRetry={() => loadDetail(true)} />
      </div>
    );
  }

  if (!data) return null;
  const { block, withdrawals } = data;
  const saved = isBookmarked(block.height);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/explorer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-brand-deep mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to PoUW Explorer
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-ink font-mono">
              Block #{formatInteger(block.height)}
            </h1>
            <OriginBadge
              origin={block.finality === "finalized" ? "live" : "simulation"}
              label={block.finality === "finalized" ? "Finalized (Hybrid PQ)" : block.finality}
            />
          </div>
          <p className="text-xs text-ink-secondary mt-1">
            {formatTimestamp(block.timestamp)} · Source: {data.source}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {block.height > 0 && (
            <Link href={`/explorer/${block.height - 1}`}>
              <Button variant="secondary" size="sm" title={`Previous block #${block.height - 1}`}>
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
            </Link>
          )}
          <Link href={`/explorer/${block.height + 1}`}>
            <Button variant="secondary" size="sm" title={`Next block #${block.height + 1}`}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link href={`/explorer/compare?a=${Math.max(0, block.height - 1)}&b=${block.height}`}>
            <Button variant="secondary" size="sm">
              <ArrowLeftRight className="h-3.5 w-3.5" /> Compare
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              toggleBookmark({
                height: block.height,
                hash: block.hash,
                miner: block.miner,
                difficulty: block.difficulty,
                finality: block.finality,
              })
            }
          >
            <Bookmark className={`h-3.5 w-3.5 ${saved ? "fill-brand text-brand" : ""}`} />
            {saved ? "Bookmarked" : "Bookmark"}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => loadDetail(true)}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <a href={getExplorerBlockUrl(block.height)} target="_blank" rel="noopener noreferrer">
            <Button size="sm">
              QMSscan <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-brand-border">
        {(
          [
            { id: "overview", label: "PoUW Overview" },
            { id: "withdrawals", label: `Reward Withdrawals (${withdrawals.length})` },
            { id: "transactions", label: `Transactions (${block.txCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabChange(tab.id)}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-brand text-brand-deep"
                : "border-transparent text-ink-secondary hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-ink">Block & Solver Parameters</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Verified on-chain fields from Casimir PoUW consensus & Reth execution layer
              </p>
            </div>

            <dl className="divide-y divide-brand-border/60 text-xs">
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Block Hash</dt>
                <dd className="font-mono text-ink flex items-center gap-1.5 break-all">
                  <span>{shortenHash(block.hash, 12, 10)}</span>
                  <CopyButton text={block.hash} label="Copy" />
                </dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Parent Hash</dt>
                <dd className="font-mono text-ink flex items-center gap-1.5">
                  <Link href={`/explorer/${block.height - 1}`} className="text-brand-deep hover:underline">
                    {shortenHash(block.parentHash, 10, 8)}
                  </Link>
                  <CopyButton text={block.parentHash} label="Copy" />
                </dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Winning Miner / Solver Address</dt>
                <dd className="font-mono text-ink flex items-center gap-2">
                  <Link href={`/solvers?address=${block.miner}`} className="text-brand-deep hover:underline">
                    {block.miner}
                  </Link>
                  <a
                    href={getExplorerAddressUrl(block.miner)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink-muted hover:text-brand-deep"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">PoUW Difficulty (expected chunks)</dt>
                <dd className="font-mono text-ink font-semibold">
                  {block.difficultyIndexed ? formatInteger(block.difficulty) : "Data unavailable (pending indexing)"}
                </dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Winning Chunk Nonce</dt>
                <dd className="font-mono text-ink">{block.nonce}</dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Gas Used / Limit</dt>
                <dd className="font-mono text-ink tabular-nums">
                  {formatInteger(Number(block.gasUsed))} / {formatInteger(Number(block.gasLimit))} ({block.gasUsedPct.toFixed(2)}%)
                </dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Block Size</dt>
                <dd className="font-mono text-ink">{formatInteger(block.sizeBytes)} bytes</dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Burnt Base Fees (EIP-1559)</dt>
                <dd className="font-mono text-ink">{formatQms(weiToQms(block.burntFeesWei, 8), 8)}</dd>
              </div>
              <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-ink-secondary">Priority Fees / Tip</dt>
                <dd className="font-mono text-ink">{formatQms(weiToQms(block.priorityFeeWei, 8), 8)}</dd>
              </div>
            </dl>
          </Card>

          <div className="space-y-6">
            {/* Reward Breakdown Card */}
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-ink">Reward Breakdown</h2>
                <OriginBadge origin={block.rewardBreakdown ? "live" : "unavailable"} label={block.rewardBreakdown ? "Verified" : "Pending"} />
              </div>
              {block.rewardBreakdown ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">New Block Reward (Miner)</span>
                    <span className="font-mono font-semibold text-ink">
                      {formatQms(block.rewardBreakdown.minerQms, 4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Finalization Proof Bonus</span>
                    <span className="font-mono text-ink">
                      {formatQms(block.rewardBreakdown.finalizationProofQms, 4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Finalization Reward (Stakers)</span>
                    <span className="font-mono text-ink">
                      {formatQms(block.rewardBreakdown.finalizationQms, 4)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-brand-border/60">
                    <span className="text-ink-secondary">Burnt Reward (no testnet staking)</span>
                    <span className="font-mono text-brand-deep">
                      {formatQms(block.rewardBreakdown.burntQms, 4)}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted pt-1 leading-relaxed">
                    Testnet reward amounts are testing parameters, not proposed mainnet tokenomics.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Reward breakdown is pending indexing or this block did not yet carry a finalization proof.
                </p>
              )}
            </Card>

            {/* QUBO Problem Instance Status */}
            <Card tinted>
              <div className="flex items-start gap-2.5 mb-2">
                <AlertCircle className="h-4 w-4 text-brand-deep shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-ink">QUBO Instance Details</h2>
                  <p className="text-[11.5px] text-ink-secondary mt-0.5">
                    Public API availability status
                  </p>
                </div>
              </div>
              <dl className="space-y-2 text-xs mt-3">
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Problem Class</span>
                  <span className="font-mono text-ink">Random QUBO (v1)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Instance Hash</span>
                  <OriginBadge origin="unavailable" label="Data unavailable" />
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Objective Value</span>
                  <OriginBadge origin="unavailable" label="Data unavailable" />
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Solution Vector</span>
                  <OriginBadge origin="unavailable" label="Data unavailable" />
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Computation Duration</span>
                  <OriginBadge origin="unavailable" label="Data unavailable" />
                </div>
              </dl>
              <p className="text-[11px] text-ink-secondary mt-3 leading-relaxed">
                Per official docs, these QUBO fields and the <span className="font-mono">.mtx.gz</span> matrix download are rendered inside QMSscan&apos;s block UI but are not yet exposed on public JSON-RPC or REST endpoints.
              </p>
              <a
                href={getExplorerBlockUrl(block.height)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 block"
              >
                <Button variant="secondary" size="sm" className="w-full">
                  Inspect full QUBO on QMSscan <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </a>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "withdrawals" && (
        <Card className="p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-brand-border flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-deep" />
            <div>
              <h2 className="text-sm font-semibold text-ink">EIP-4895 Reward Payout Withdrawals</h2>
              <p className="text-xs text-ink-secondary">
                QMS pays block #{formatInteger(block.height - 1)} rewards inside block #{formatInteger(block.height)} as protocol withdrawals.
              </p>
            </div>
          </div>
          {withdrawals.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-secondary">
              No withdrawals recorded in this block.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Index</th>
                    <th className="px-4 py-2.5 text-left font-medium">Receiver</th>
                    <th className="px-4 py-2.5 text-right font-medium">Amount (QMS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60">
                  {withdrawals.map((w) => (
                    <tr key={w.index}>
                      <td className="px-4 py-3 font-mono">{w.index}</td>
                      <td className="px-4 py-3 font-mono">
                        <Link href={`/solvers?address=${w.receiver}`} className="text-brand-deep hover:underline">
                          {w.receiver}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatQms(w.amountQms, 6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === "transactions" && (
        <Card className="p-0 overflow-hidden">
          {txLoading ? (
            <div className="p-6 space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          ) : !txs || txs.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-secondary">
              No transactions returned for this block.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Tx Hash</th>
                    <th className="px-4 py-2.5 text-left font-medium">Method</th>
                    <th className="px-4 py-2.5 text-left font-medium">From → To</th>
                    <th className="px-4 py-2.5 text-right font-medium">Value</th>
                    <th className="px-4 py-2.5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60">
                  {txs.map((tx) => (
                    <tr key={tx.hash} className="hover:bg-brand-light/40">
                      <td className="px-4 py-3 font-mono">
                        <a
                          href={getExplorerTxUrl(tx.hash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-deep hover:underline"
                        >
                          {shortenHash(tx.hash, 8, 6)}
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-brand-light border border-brand-border px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          {tx.method ?? "transfer"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary">
                        {shortenAddress(tx.from, 4)} → {tx.to ? shortenAddress(tx.to, 4) : "Contract"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatQms(tx.valueQms, 4)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={tx.status === "ok" ? "text-emerald-700 font-medium" : "text-ink-secondary"}>
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
