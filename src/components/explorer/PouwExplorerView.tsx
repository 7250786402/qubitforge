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
import { useStore } from "@/components/providers/StoreProvider";
import { QMS_PROBLEM_CATEGORIES, getExplorerBlockUrl } from "@/lib/qms/constants";
import {
  formatInteger,
  formatNumber,
  formatRelativeTime,
  shortenAddress,
  shortenHash,
} from "@/lib/qms/format";
import type { QmsBlockRecord } from "@/lib/qms/types";

export function PouwExplorerView() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";

  const { isBookmarked, toggleBookmark } = useStore();
  const [blocks, setBlocks] = useState<QmsBlockRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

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

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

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

  const activeCategory = QMS_PROBLEM_CATEGORIES.find((c) => c.id === selectedCategory) ?? QMS_PROBLEM_CATEGORIES[0];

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
    <div className="space-y-6">
      <SectionHeader
        title="PoUW Explorer"
        description="Explore verified QMS v1 Proof-of-Useful-Work consensus blocks, solver winners, difficulty adjustments, and problem categories."
        badge={<OriginBadge origin="live" label="QMS v1 · QUBO Consensus" />}
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => loadBlocks(undefined, false, true)}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {/* Problem Categories Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {QMS_PROBLEM_CATEGORIES.map((cat) => {
          const isSelected = cat.id === selectedCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`text-left rounded-xl p-4 border transition-all ${
                isSelected
                  ? "bg-gradient-to-br from-brand-soft/70 to-white border-brand shadow-card"
                  : "bg-white border-brand-border hover:border-brand/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-ink">{cat.shortName}</span>
                <OriginBadge
                  origin={cat.status === "live" ? "live" : "planned"}
                  label={cat.status === "live" ? "Live v1" : "Planned v2+"}
                />
              </div>
              <div className="text-[13px] font-medium text-ink leading-snug">{cat.name}</div>
              <div className="mt-2 font-mono text-[11px] text-brand-deep truncate">
                {cat.mathForm}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Category Context */}
      <Card tinted className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">{activeCategory.name}</h2>
            <OriginBadge
              origin={activeCategory.status === "live" ? "live" : "planned"}
              label={activeCategory.release}
            />
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">{activeCategory.description}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {activeCategory.applications.map((app) => (
              <span
                key={app}
                className="rounded-md bg-white border border-brand-border px-2 py-0.5 text-[11px] text-ink-secondary"
              >
                {app}
              </span>
            ))}
          </div>
        </div>
        {activeCategory.status === "planned" && (
          <div className="shrink-0">
            <Link href="/simulator">
              <Button size="sm">Try Local Simulation</Button>
            </Link>
          </div>
        )}
      </Card>

      {/* Honest Data Availability Callout */}
      <div className="rounded-xl border border-brand-border bg-brand-light/70 px-4 py-3 flex items-start gap-2.5 text-xs text-ink-secondary">
        <Info className="h-4 w-4 text-brand-deep shrink-0 mt-0.5" />
        <p>
          <strong className="text-ink">Verified API scope:</strong> QMS v1 runs Casimir PoUW on
          randomly generated QUBO instances (no commercial client submissions yet until QMS v2).
          Public JSON-RPC and Blockscout v2 APIs expose block height, difficulty, nonce, miner,
          finality, rewards, and gas. Raw{" "}
          <span className="font-mono text-ink">.mtx.gz</span> instance downloads and objective
          values are currently viewable only in the{" "}
          <a
            href="https://testnet.qmsscan.io"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-deep underline hover:opacity-80"
          >
            QMSscan block UI
          </a>{" "}
          and are marked <span className="font-medium text-ink">Data unavailable</span> via API
          inside detail pages.
        </p>
      </div>

      {activeCategory.status === "planned" ? (
        <EmptyState
          title={`${activeCategory.name} is not live on QMS Testnet yet`}
          description="QMS Network v2 introduces the on-chain commercial marketplace and client problem submissions. No fake active problems are displayed here. Switch to QUBO (Consensus Instances) above to inspect live mined blocks, or test educational formulations in the Work Simulator."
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
          {/* Filter Bar */}
          <Card className="p-4 flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by block height, hash, miner, or nonce…"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-brand-border bg-white text-sm focus:border-brand focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Filter className="h-4 w-4 text-ink-muted hidden sm:block" />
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
                {filtered.length} / {blocks.length} records
              </span>
            </div>
          </Card>

          {error && <ErrorState message={error} onRetry={() => loadBlocks(undefined, false, true)} />}

          {/* Live PoUW Block Table */}
          <Card className="p-0 overflow-hidden">
            {loading && blocks.length === 0 ? (
              <div className="p-5 space-y-3">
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
                <table className="w-full text-sm">
                  <thead className="bg-surface-tint text-[11px] uppercase tracking-wider text-ink-secondary border-b border-brand-border">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Block / Instance</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Winning Miner</th>
                      <th className="px-4 py-3 text-right font-medium">Difficulty</th>
                      <th className="px-4 py-3 text-left font-medium hidden md:table-cell">Nonce</th>
                      <th className="px-4 py-3 text-right font-medium hidden sm:table-cell">Gas Used</th>
                      <th className="px-4 py-3 text-right font-medium">Txs</th>
                      <th className="px-4 py-3 text-right font-medium hidden lg:table-cell">Interval</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border/60">
                    {filtered.map((blk) => {
                      const saved = isBookmarked(blk.height);
                      return (
                        <tr key={blk.height} className="hover:bg-brand-light/40 transition-colors">
                          <td className="px-4 py-3">
                            <Link
                              href={`/explorer/${blk.height}`}
                              className="font-mono text-xs font-semibold text-brand-deep hover:underline block"
                            >
                              #{formatInteger(blk.height)}
                            </Link>
                            <span className="font-mono text-[11px] text-ink-muted">
                              {shortenHash(blk.hash, 6, 4)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                blk.finality === "finalized"
                                  ? "qf-badge-live text-[11px] py-0.5 px-2"
                                  : "qf-badge-sim text-[11px] py-0.5 px-2"
                              }
                            >
                              {blk.finality}
                            </span>
                            <div className="text-[10.5px] text-ink-muted mt-0.5">
                              {formatRelativeTime(blk.timestamp)}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">
                            <Link
                              href={`/solvers?address=${blk.miner}`}
                              className="text-ink hover:text-brand-deep"
                            >
                              {shortenAddress(blk.miner, 5)}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                            {blk.difficultyIndexed ? (
                              formatInteger(blk.difficulty)
                            ) : (
                              <span className="text-ink-muted">Pending</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11.5px] text-ink-secondary hidden md:table-cell">
                            {shortenHash(blk.nonce, 6, 4)}
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums hidden sm:table-cell">
                            {formatNumber(blk.gasUsedPct, 1)}%
                          </td>
                          <td className="px-4 py-3 text-right text-xs tabular-nums">{blk.txCount}</td>
                          <td className="px-4 py-3 text-right text-xs text-ink-secondary tabular-nums hidden lg:table-cell">
                            {blk.blockIntervalSec !== null ? `${blk.blockIntervalSec}s` : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                disabled={bookmarkBusy === blk.height}
                                onClick={() => handleBookmark(blk)}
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
                                title="Open on QMSscan for .mtx.gz QUBO"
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

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-brand-border bg-surface-tint flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
              <span>
                Source: QMSscan v2 API {fetchedAt ? `· Fetched ${formatRelativeTime(fetchedAt)}` : ""}
              </span>
              {nextCursor && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => loadBlocks(nextCursor, true)}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading older blocks…" : "Load 50 older blocks"}
                </Button>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
