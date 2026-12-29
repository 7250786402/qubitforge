"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  ExternalLink,
  Filter,
  Info,
  RefreshCw,
  Search,
  ChevronRight,
  Blocks,
  FileCode2,
  Grid3X3,
  ArrowLeftRight,
} from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  OriginBadge,
  SectionHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { QuboMatrixViewer } from "@/components/explorer/QuboMatrixViewer";
import { useStore } from "@/components/providers/StoreProvider";
import { QMS_PROBLEM_CATEGORIES, getExplorerAddressUrl, getExplorerBlockUrl } from "@/lib/qms/constants";
import {
  formatInteger,
  formatNumber,
  formatQms,
  formatRelativeTime,
  shortenAddress,
  shortenHash,
} from "@/lib/qms/format";
import type { QmsBlockRecord, QmsSmartContractSummary } from "@/lib/qms/types";

type ExplorerTab = "blocks" | "contracts" | "mtx";

export function PouwExplorerView() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const initialTab = searchParams.get("tab");

  const { isBookmarked, toggleBookmark } = useStore();
  const [activeTab, setActiveTab] = useState<ExplorerTab>(
    initialTab === "contracts" || initialTab === "mtx" ? initialTab : "blocks"
  );

  const [blocks, setBlocks] = useState<QmsBlockRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

  const [contracts, setContracts] = useState<QmsSmartContractSummary[]>([]);
  const [contractsLoading, setContractsLoading] = useState(false);
  const [contractsError, setContractsError] = useState<string | null>(null);
  const [contractQuery, setContractQuery] = useState("");

  const [query, setQuery] = useState(initialQuery);
  const [finalityFilter, setFinalityFilter] = useState<"all" | "finalized" | "unfinalized">("all");
  const [minerFilter, setMinerFilter] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("qubo-consensus");
  const [bookmarkBusy, setBookmarkBusy] = useState<number | null>(null);

  const loadBlocks = useCallback(async (cursor?: number, append = false, refresh = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ pages: append ? "1" : "2" });
      if (cursor !== undefined) qs.set("cursor", String(cursor));
      if (refresh) qs.set("refresh", "1");
      const res = await fetch(`/api/qms/blocks?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        blocks: QmsBlockRecord[];
        nextBlockNumber: number | null;
        fetchedAt: string;
      };
      setBlocks((prev) => {
        if (!append) return json.blocks;
        const map = new Map<number, QmsBlockRecord>();
        for (const b of prev) map.set(b.height, b);
        for (const b of json.blocks) map.set(b.height, b);
        return Array.from(map.values()).sort((a, b) => b.height - a.height);
      });
      setNextCursor(json.nextBlockNumber);
      setFetchedAt(json.fetchedAt);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load PoUW block records");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  const loadContracts = useCallback(async (refresh = false) => {
    setContractsLoading(true);
    try {
      const res = await fetch(`/api/qms/contracts${refresh ? "?refresh=1" : ""}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { contracts?: QmsSmartContractSummary[] };
      setContracts(Array.isArray(json.contracts) ? json.contracts : []);
      setContractsError(null);
    } catch (err) {
      setContractsError(err instanceof Error ? err.message : "Failed to load contracts");
    } finally {
      setContractsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBlocks();
  }, [loadBlocks]);

  useEffect(() => {
    if (activeTab === "contracts" && contracts.length === 0 && !contractsLoading) {
      void loadContracts(false);
    }
  }, [activeTab, contracts.length, contractsLoading, loadContracts]);

  const uniqueMiners = useMemo(
    () => Array.from(new Set(blocks.map((b) => b.miner).filter(Boolean))).sort(),
    [blocks]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return blocks.filter((b) => {
      if (finalityFilter !== "all" && b.finality !== finalityFilter) return false;
      if (minerFilter !== "all" && b.miner !== minerFilter) return false;
      if (q) {
        const hit =
          String(b.height).includes(q) ||
          b.hash.toLowerCase().includes(q) ||
          b.miner.toLowerCase().includes(q) ||
          b.nonce.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [blocks, query, finalityFilter, minerFilter]);

  const filteredContracts = useMemo(() => {
    const q = contractQuery.trim().toLowerCase();
    if (!q) return contracts;
    return contracts.filter(
      (c) =>
        c.address.toLowerCase().includes(q) ||
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.compilerVersion ?? "").toLowerCase().includes(q)
    );
  }, [contracts, contractQuery]);

  const activeCategory =
    QMS_PROBLEM_CATEGORIES.find((c) => c.id === selectedCategory) ?? QMS_PROBLEM_CATEGORIES[0];

  const handleBookmark = async (blk: QmsBlockRecord) => {
    setBookmarkBusy(blk.height);
    try {
      await toggleBookmark({
        height: blk.height,
        hash: blk.hash,
        miner: blk.miner,
        difficulty: blk.difficulty,
        finality: blk.finality,
      });
    } finally {
      setBookmarkBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="PoUW Explorer"
        description="Inspect QMS v1 Casimir consensus blocks, verified EVM contracts, and local .mtx.gz QUBO instances."
        badge={<OriginBadge origin="live" label="QMS Testnet · v1" />}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/explorer/compare">
              <Button size="sm" variant="secondary">
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Compare Blocks
              </Button>
            </Link>
            {activeTab === "blocks" ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void loadBlocks(undefined, false, true)}
                disabled={loading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            ) : activeTab === "contracts" ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void loadContracts(true)}
                disabled={contractsLoading}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${contractsLoading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Primary Explorer Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-brand-border">
        {[
          { id: "blocks" as const, label: "Consensus Blocks", icon: Blocks },
          { id: "contracts" as const, label: `Verified Contracts${contracts.length ? ` (${contracts.length})` : ""}`, icon: FileCode2 },
          { id: "mtx" as const, label: "QUBO .mtx.gz Viewer", icon: Grid3X3 },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                active
                  ? "border-brand-deep text-brand-deep"
                  : "border-transparent text-ink-secondary hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === "mtx" && <QuboMatrixViewer />}

      {activeTab === "contracts" && (
        <div className="space-y-4">
          <Card className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={contractQuery}
                onChange={(e) => setContractQuery(e.target.value)}
                placeholder="Filter by contract address, name, or compiler…"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-brand-border bg-white text-xs focus:border-brand focus:outline-none"
              />
            </div>
            <span className="text-xs text-ink-secondary whitespace-nowrap">
              {filteredContracts.length} verified contracts · Source: QMSscan v2
            </span>
          </Card>

          {contractsError && <ErrorState message={contractsError} onRetry={() => void loadContracts(true)} />}

          <Card className="p-0 overflow-hidden">
            {contractsLoading && contracts.length === 0 ? (
              <div className="p-5 space-y-2.5">
                {Array.from({ length: 7 }).map((_, i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : filteredContracts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No matching verified contracts"
                  description="Clear the filter or refresh to load verified Solidity contracts from QMSscan."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-surface-tint text-[11px] uppercase tracking-wider text-ink-muted border-b border-brand-border">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-medium">Contract</th>
                      <th className="px-4 py-2.5 text-left font-medium">Compiler</th>
                      <th className="px-4 py-2.5 text-left font-medium hidden md:table-cell">Flags</th>
                      <th className="px-4 py-2.5 text-right font-medium">Txs</th>
                      <th className="px-4 py-2.5 text-right font-medium hidden sm:table-cell">Balance</th>
                      <th className="px-4 py-2.5 text-right font-medium">Verified</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {filteredContracts.map((c) => (
                      <tr key={c.address} className="hover:bg-brand-light/40 transition-colors">
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-ink">{c.name ?? "Unnamed Contract"}</div>
                          <a
                            href={getExplorerAddressUrl(c.address)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[11px] text-brand-deep hover:underline inline-flex items-center gap-1"
                          >
                            {shortenAddress(c.address, 6)}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-ink-secondary">
                          {c.compilerVersion ? c.compilerVersion.split("+")[0] : "n/a"}
                        </td>
                        <td className="px-4 py-2.5 hidden md:table-cell">
                          <div className="flex flex-wrap gap-1">
                            {c.optimizationEnabled && (
                              <span className="rounded bg-surface-tint border border-brand-border px-1.5 py-0.5 text-[10px] text-ink-secondary">
                                Opt
                              </span>
                            )}
                            {c.isProxy && (
                              <span className="qf-badge-pink text-[10px] py-0 px-1.5">Proxy</span>
                            )}
                            {c.licenseType && (
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600">
                                {c.licenseType}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {formatInteger(c.txCount)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums hidden sm:table-cell">
                          {formatQms(c.coinBalanceQms, 2)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-ink-muted whitespace-nowrap">
                          {formatRelativeTime(c.verifiedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === "blocks" && (
        <>
          {/* Problem Categories Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {QMS_PROBLEM_CATEGORIES.map((cat) => {
              const isSelected = cat.id === selectedCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`text-left rounded-xl p-3.5 border transition-colors ${
                    isSelected
                      ? "bg-brand-light border-brand-deep"
                      : "bg-white border-brand-border hover:border-brand/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-ink">{cat.shortName}</span>
                    <OriginBadge
                      origin={cat.status === "live" ? "live" : "planned"}
                      label={cat.status === "live" ? "Live v1" : "Planned v2+"}
                    />
                  </div>
                  <div className="text-[12.5px] font-medium text-ink leading-snug">{cat.name}</div>
                  <div className="mt-1.5 font-mono text-[11px] text-brand-deep truncate">
                    {cat.mathForm}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-brand-border bg-white px-4 py-2.5 flex items-start gap-2 text-xs text-ink-secondary">
            <Info className="h-4 w-4 text-brand-deep shrink-0 mt-0.5" />
            <p>
              QMS v1 runs Casimir PoUW on randomly generated QUBO instances. Raw{" "}
              <code className="font-mono text-ink">.mtx.gz</code> payloads are available on QMSscan web UI and can be inspected locally in the{" "}
              <button
                type="button"
                onClick={() => setActiveTab("mtx")}
                className="text-brand-deep font-medium underline"
              >
                QUBO .mtx.gz Viewer
              </button>{" "}
              tab.
            </p>
          </div>

          {activeCategory.status === "planned" ? (
            <EmptyState
              title={`${activeCategory.name} is planned for QMS v2+`}
              description="Commercial marketplace problem submission is not yet active on QMS Testnet v1. Switch to QUBO (Consensus Instances) to browse live blocks, or test this problem class in the local Work Simulator."
              action={
                <div className="flex flex-wrap gap-2 justify-center">
                  <Button variant="secondary" size="sm" onClick={() => setSelectedCategory("qubo-consensus")}>
                    View Live QUBO Blocks
                  </Button>
                  <Link href="/simulator">
                    <Button size="sm">Open Work Simulator</Button>
                  </Link>
                </div>
              }
            />
          ) : (
            <>
              <Card className="p-3.5 flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter by block height, hash, miner, or nonce…"
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-brand-border bg-white text-xs focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-ink-muted hidden sm:block" />
                  <select
                    aria-label="Filter by finality status"
                    value={finalityFilter}
                    onChange={(e) => setFinalityFilter(e.target.value as typeof finalityFilter)}
                    className="h-9 rounded-lg border border-brand-border bg-white px-2.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                  >
                    <option value="all">All finality</option>
                    <option value="finalized">Finalized only</option>
                    <option value="unfinalized">Unfinalized only</option>
                  </select>

                  <select
                    aria-label="Filter by miner address"
                    value={minerFilter}
                    onChange={(e) => setMinerFilter(e.target.value)}
                    className="h-9 rounded-lg border border-brand-border bg-white px-2.5 text-xs font-medium text-ink font-mono focus:border-brand focus:outline-none"
                  >
                    <option value="all">All miners ({uniqueMiners.length})</option>
                    {uniqueMiners.map((m) => (
                      <option key={m} value={m}>
                        {shortenAddress(m, 5)}
                      </option>
                    ))}
                  </select>

                  <span className="text-xs text-ink-secondary whitespace-nowrap px-1">
                    {filtered.length} / {blocks.length}
                  </span>
                </div>
              </Card>

              {error && <ErrorState message={error} onRetry={() => void loadBlocks(undefined, false, true)} />}

              <Card className="p-0 overflow-hidden">
                {loading && blocks.length === 0 ? (
                  <div className="p-5 space-y-2.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <Skeleton key={i} className="h-10" />
                    ))}
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No matching PoUW blocks"
                      description="Adjust your search query or finality/miner filters to see live consensus records."
                      action={
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setQuery("");
                            setFinalityFilter("all");
                            setMinerFilter("all");
                          }}
                        >
                          Clear filters
                        </Button>
                      }
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-surface-tint text-[11px] uppercase tracking-wider text-ink-muted border-b border-brand-border">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-medium">Block</th>
                          <th className="px-4 py-2.5 text-left font-medium">Status</th>
                          <th className="px-4 py-2.5 text-left font-medium">Miner</th>
                          <th className="px-4 py-2.5 text-right font-medium">Difficulty</th>
                          <th className="px-4 py-2.5 text-left font-medium hidden md:table-cell">Nonce</th>
                          <th className="px-4 py-2.5 text-right font-medium hidden sm:table-cell">Gas %</th>
                          <th className="px-4 py-2.5 text-right font-medium">Txs</th>
                          <th className="px-4 py-2.5 text-right font-medium hidden lg:table-cell">Delta</th>
                          <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-border/60">
                        {filtered.map((blk) => {
                          const saved = isBookmarked(blk.height);
                          return (
                            <tr key={blk.height} className="hover:bg-brand-light/40 transition-colors">
                              <td className="px-4 py-2.5">
                                <Link
                                  href={`/explorer/${blk.height}`}
                                  className="font-mono font-semibold text-brand-deep hover:underline block"
                                >
                                  #{formatInteger(blk.height)}
                                </Link>
                                <span className="font-mono text-[10.5px] text-ink-muted">
                                  {shortenHash(blk.hash, 6, 4)}
                                </span>
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={
                                    blk.finality === "finalized"
                                      ? "qf-badge-live text-[10.5px] py-0.5 px-2"
                                      : "qf-badge-sim text-[10.5px] py-0.5 px-2"
                                  }
                                >
                                  {blk.finality}
                                </span>
                                <div className="text-[10.5px] text-ink-muted mt-0.5">
                                  {formatRelativeTime(blk.timestamp)}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono">
                                <Link href={`/solvers?address=${blk.miner}`} className="text-ink hover:text-brand-deep">
                                  {shortenAddress(blk.miner, 5)}
                                </Link>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {blk.difficultyIndexed ? (
                                  formatInteger(blk.difficulty)
                                ) : (
                                  <span className="text-ink-muted">Pending</span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-ink-secondary hidden md:table-cell">
                                {shortenHash(blk.nonce, 6, 4)}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums hidden sm:table-cell">
                                {formatNumber(blk.gasUsedPct, 1)}%
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{blk.txCount}</td>
                              <td className="px-4 py-2.5 text-right text-ink-secondary tabular-nums hidden lg:table-cell">
                                {blk.blockIntervalSec !== null ? `${blk.blockIntervalSec}s` : "n/a"}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    disabled={bookmarkBusy === blk.height}
                                    onClick={() => void handleBookmark(blk)}
                                    aria-label={saved ? "Remove bookmark" : "Bookmark block"}
                                    title={saved ? "Bookmarked" : "Bookmark block"}
                                    className={`p-1.5 rounded-lg border transition-colors ${
                                      saved
                                        ? "bg-brand-soft border-brand-border text-brand-deep"
                                        : "bg-white border-transparent text-ink-muted hover:text-brand-deep hover:bg-brand-light"
                                    }`}
                                  >
                                    <Bookmark className={`h-3.5 w-3.5 ${saved ? "fill-current" : ""}`} />
                                  </button>
                                  <a
                                    href={getExplorerBlockUrl(blk.height)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open on QMSscan"
                                    className="p-1.5 rounded-lg text-ink-muted hover:text-brand-deep hover:bg-brand-light transition-colors"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                  <Link
                                    href={`/explorer/${blk.height}`}
                                    title="Inspect details"
                                    className="p-1.5 rounded-lg text-ink-muted hover:text-brand-deep hover:bg-brand-light transition-colors"
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="px-4 py-2.5 border-t border-brand-border bg-surface-tint flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                  <span>
                    Source: QMSscan v2 {fetchedAt ? `· Fetched ${formatRelativeTime(fetchedAt)}` : ""}
                  </span>
                  {nextCursor && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void loadBlocks(nextCursor, true)}
                      disabled={loadingMore}
                    >
                      {loadingMore ? "Loading…" : "Load 50 older blocks"}
                    </Button>
                  )}
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
