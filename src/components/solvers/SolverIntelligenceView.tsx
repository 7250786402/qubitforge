"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ExternalLink,
  Info,
  RefreshCw,
  Search,
  CheckSquare,
  Square,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  OriginBadge,
  SectionHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { getExplorerAddressUrl } from "@/lib/qms/constants";
import {
  formatInteger,
  formatNumber,
  formatQms,
  formatRelativeTime,
  isValidEvmAddress,
  shortenAddress,
} from "@/lib/qms/format";
import type { QmsAddressDetail, QmsSolverDirectoryPayload } from "@/lib/qms/types";

const CHART_COLORS = ["#DB2777", "#EC4899", "#F472B6", "#9D174D", "#BE185D", "#F9A8D4"];

export function SolverIntelligenceView() {
  const searchParams = useSearchParams();
  const initialAddr = searchParams.get("address") ?? "";

  const [data, setData] = useState<QmsSolverDirectoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pages, setPages] = useState<1 | 2 | 3>(2);
  const [search, setSearch] = useState(initialAddr);
  const [selectedCompare, setSelectedCompare] = useState<string[]>([]);

  const [lookupAddr, setLookupAddr] = useState(isValidEvmAddress(initialAddr) ? initialAddr : "");
  const [addrDetail, setAddrDetail] = useState<QmsAddressDetail | null>(null);
  const [addrLoading, setAddrLoading] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);

  const loadSolvers = useCallback(
    async (pageCount = pages, refresh = false) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ pages: String(pageCount) });
        if (refresh) qs.set("refresh", "1");
        const res = await fetch(`/api/qms/solvers?${qs.toString()}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as QmsSolverDirectoryPayload;
        setData(json);
        setSelectedCompare((prev) =>
          prev.length > 0 ? prev.filter((a) => json.miners.some((m) => m.address === a)) : json.miners.slice(0, 3).map((m) => m.address)
        );
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load solver profiles");
      } finally {
        setLoading(false);
      }
    },
    [pages]
  );

  useEffect(() => {
    loadSolvers(pages, false);
  }, [pages, loadSolvers]);

  const fetchAddress = useCallback(async (address: string) => {
    if (!isValidEvmAddress(address)) {
      setAddrError("Enter a valid 0x EVM address (42 characters).");
      return;
    }
    setAddrLoading(true);
    setAddrError(null);
    try {
      const res = await fetch(`/api/qms/address/${encodeURIComponent(address)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Lookup failed (HTTP ${res.status})`);
      const json = (await res.json()) as { address: QmsAddressDetail };
      setAddrDetail(json.address);
    } catch (err) {
      setAddrDetail(null);
      setAddrError(err instanceof Error ? err.message : "Address lookup failed");
    } finally {
      setAddrLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isValidEvmAddress(initialAddr)) {
      fetchAddress(initialAddr);
    }
  }, [initialAddr, fetchAddress]);

  const filteredMiners = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.miners;
    return data.miners.filter((m) => m.address.toLowerCase().includes(q));
  }, [data, search]);

  const comparedMiners = useMemo(() => {
    if (!data) return [];
    return data.miners.filter((m) => selectedCompare.includes(m.address));
  }, [data, selectedCompare]);

  const difficultySeries = useMemo(() => {
    if (!data) return [];
    const ordered = [...data.blocks].filter((b) => b.difficultyIndexed).sort((a, b) => a.height - b.height);
    return ordered.map((b) => {
      const row: Record<string, number | string | null> = {
        height: b.height,
        label: `#${String(b.height).slice(-3)}`,
      };
      for (const addr of selectedCompare) {
        row[addr] = b.miner === addr ? b.difficulty : null;
      }
      return row;
    });
  }, [data, selectedCompare]);

  const toggleCompare = (addr: string) => {
    setSelectedCompare((prev) =>
      prev.includes(addr) ? prev.filter((a) => a !== addr) : [...prev, addr].slice(0, 5)
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Solver Intelligence"
        description="Observed QMS Testnet block-producing miner addresses and locally computed sample statistics — with zero invented rankings or fake scores."
        badge={<OriginBadge origin="computed" label="Live Sample Analytics" />}
        actions={
          <div className="flex items-center gap-2">
            <select
              aria-label="Sample window size"
              value={pages}
              onChange={(e) => setPages(Number(e.target.value) as 1 | 2 | 3)}
              className="h-8 rounded-lg border border-brand-border bg-white px-2.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
            >
              <option value={1}>Sample ~50 blocks</option>
              <option value={2}>Sample ~100 blocks</option>
              <option value={3}>Sample ~150 blocks</option>
            </select>
            <Button variant="secondary" size="sm" onClick={() => loadSolvers(pages, true)} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Verified vs Calculated Distinction Banner */}
      <div className="rounded-xl border border-brand-border bg-brand-light/70 px-4 py-3 flex items-start gap-2.5 text-xs text-ink-secondary">
        <Info className="h-4 w-4 text-brand-deep shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            <strong className="text-ink">Data provenance:</strong> Miner addresses, balances, block
            heights, gas usage, and rewards are <span className="text-emerald-700 font-medium">verified on-chain</span>.
            Block share %, average difficulty, and average interval are{" "}
            <span className="text-brand-deep font-medium">locally calculated</span> over the sampled
            block window ({data ? `${data.sampleMeta.blocksSampled} blocks, #${formatInteger(data.sampleMeta.fromHeight)}–#${formatInteger(data.sampleMeta.toHeight)}` : "loading…"}).
          </p>
          <p>
            Failed computation counts, computation duration, solution quality, and global solver rankings are{" "}
            <strong className="text-ink">Data unavailable</strong> in public QMS v1 APIs (only winning blocks appear on-chain).
          </p>
        </div>
      </div>

      {/* Live On-Chain Address Inspector */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">On-Chain Address Inspector</h2>
            <p className="text-xs text-ink-secondary">
              Query any QMS Testnet miner or account directly from QMSscan{" "}
              <code className="font-mono text-[11px] bg-brand-light border border-brand-border/80 rounded px-1 py-0.5 text-brand-deep">
                /api/v2/addresses
              </code>
            </p>
          </div>
          <OriginBadge origin="live" label="Verified On-Chain" />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchAddress(lookupAddr.trim());
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={lookupAddr}
              onChange={(e) => setLookupAddr(e.target.value)}
              placeholder="0x0000000000000000000000000000000000000101"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-brand-border bg-white font-mono text-xs focus:border-brand focus:outline-none"
            />
          </div>
          <Button type="submit" size="sm" disabled={addrLoading}>
            {addrLoading ? "Looking up…" : "Inspect Address"}
          </Button>
        </form>
        {addrError && <p className="mt-2 text-xs text-red-600">{addrError}</p>}
        {addrDetail && (
          <div className="mt-4 rounded-xl bg-surface-tint border border-brand-border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-ink-secondary">Address</div>
              <div className="font-mono text-ink mt-1 flex items-center gap-1.5">
                {shortenAddress(addrDetail.hash, 6)}
                <a href={getExplorerAddressUrl(addrDetail.hash)} target="_blank" rel="noopener noreferrer" className="text-brand-deep">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
            <div>
              <div className="text-ink-secondary">Native QMS Balance</div>
              <div className="font-mono font-semibold text-ink mt-1">
                {formatQms(addrDetail.coinBalanceQms, 4)}
              </div>
            </div>
            <div>
              <div className="text-ink-secondary">Validated Blocks Flag</div>
              <div className="font-medium text-ink mt-1">
                {addrDetail.hasValidatedBlocks ? "Yes (miner recorded)" : "No"}
              </div>
            </div>
            <div>
              <div className="text-ink-secondary">Balance Updated At Block</div>
              <div className="font-mono text-ink mt-1">
                {addrDetail.blockNumberUpdatedAt ? `#${formatInteger(addrDetail.blockNumberUpdatedAt)}` : "Data unavailable"}
              </div>
            </div>
          </div>
        )}
      </Card>

      {error && <ErrorState message={error} onRetry={() => loadSolvers(pages, true)} />}

      {/* Charts */}
      {data && data.miners.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink">Sample Block Share</h2>
                <p className="text-xs text-ink-secondary">
                  Proportion of blocks won across sampled {data.sampleMeta.blocksSampled} blocks
                </p>
              </div>
              <OriginBadge origin="computed" label="Calculated" />
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.miners} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE8" vertical={false} />
                  <XAxis
                    dataKey="address"
                    tickFormatter={(v: string) => shortenAddress(v, 3)}
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={{ stroke: "#F1DCE8" }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#F1DCE8",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    labelFormatter={(v) => shortenAddress(String(v), 6)}
                    formatter={(value: number) => [`${value}%`, "Block share"]}
                  />
                  <Bar dataKey="blockSharePct" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {data.miners.map((entry, idx) => (
                      <Cell key={entry.address} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink">Difficulty by Winning Miner</h2>
                <p className="text-xs text-ink-secondary">
                  Selected miners compared across indexed block heights
                </p>
              </div>
              <OriginBadge origin="live" label="QMSscan" />
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={difficultySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE8" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={{ stroke: "#F1DCE8" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#F1DCE8",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    labelFormatter={(v, payload) =>
                      payload?.[0]?.payload?.height
                        ? `Block #${formatInteger(Number(payload[0].payload.height))}`
                        : String(v)
                    }
                    formatter={(value: number, name: string) => [
                      formatInteger(value),
                      shortenAddress(name, 4),
                    ]}
                  />
                  {selectedCompare.map((addr, idx) => (
                    <Line
                      key={addr}
                      type="monotone"
                      dataKey={addr}
                      stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Directory Table */}
      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Observed Miner Directory</h2>
            <p className="text-xs text-ink-secondary">
              Select addresses to compare side-by-side below · Sorted by block count in sample (not a quality score)
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter address…"
            className="h-8 w-full sm:w-56 rounded-lg border border-brand-border bg-white px-3 text-xs focus:border-brand focus:outline-none"
          />
        </div>

        {loading && !data ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : filteredMiners.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching miners in sample"
              description="Try clearing the address filter or expanding the block sample window."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
                <tr>
                  <th className="px-4 py-3 text-left font-medium w-10">Cmp</th>
                  <th className="px-4 py-3 text-left font-medium">Miner Address (On-Chain)</th>
                  <th className="px-4 py-3 text-right font-medium">Blocks</th>
                  <th className="px-4 py-3 text-right font-medium">Share</th>
                  <th className="px-4 py-3 text-right font-medium">Avg Difficulty</th>
                  <th className="px-4 py-3 text-right font-medium hidden md:table-cell">Avg Interval</th>
                  <th className="px-4 py-3 text-right font-medium hidden lg:table-cell">Avg Gas %</th>
                  <th className="px-4 py-3 text-right font-medium hidden sm:table-cell">Failed / Quality</th>
                  <th className="px-4 py-3 text-right font-medium">Latest Block</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60">
                {filteredMiners.map((m) => {
                  const checked = selectedCompare.includes(m.address);
                  return (
                    <tr key={m.address} className="hover:bg-brand-light/40 transition-colors">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleCompare(m.address)}
                          aria-label={`Compare ${m.address}`}
                          className="text-brand-deep hover:opacity-80"
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4 text-ink-muted" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <button
                          type="button"
                          onClick={() => {
                            setLookupAddr(m.address);
                            fetchAddress(m.address);
                          }}
                          className="text-brand-deep hover:underline font-medium"
                        >
                          {shortenAddress(m.address, 6)}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {m.blocksInSample}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{m.blockSharePct}%</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {m.avgDifficulty !== null ? formatNumber(m.avgDifficulty, 1) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums hidden md:table-cell">
                        {m.avgIntervalSec !== null ? `${m.avgIntervalSec}s` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums hidden lg:table-cell">
                        {m.avgGasUsedPct}%
                      </td>
                      <td className="px-4 py-3 text-right text-ink-muted hidden sm:table-cell">
                        Data unavailable
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/explorer/${m.latestBlockHeight}`}
                          className="font-mono text-brand-deep hover:underline"
                        >
                          #{formatInteger(m.latestBlockHeight)}
                        </Link>
                        <div className="text-[10.5px] text-ink-muted">
                          {formatRelativeTime(m.latestBlockTime)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Side-by-Side Comparison */}
      {comparedMiners.length >= 2 && (
        <Card tinted>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Side-by-Side Miner Comparison</h2>
              <p className="text-xs text-ink-secondary">
                Comparing {comparedMiners.length} selected miners over the sampled window
              </p>
            </div>
            <OriginBadge origin="computed" label="Locally Calculated" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {comparedMiners.map((m) => (
              <div key={m.address} className="rounded-xl bg-white border border-brand-border p-4 text-xs space-y-2">
                <div className="font-mono font-semibold text-brand-deep flex items-center justify-between">
                  <span>{shortenAddress(m.address, 6)}</span>
                  <span className="qf-badge-pink text-[10px] py-0 px-2">{m.blockSharePct}% share</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Blocks Won (sample)</span>
                  <span className="font-mono">{m.blocksInSample}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Difficulty Range</span>
                  <span className="font-mono">
                    {m.minDifficulty !== null && m.maxDifficulty !== null
                      ? `${formatInteger(m.minDifficulty)}–${formatInteger(m.maxDifficulty)}`
                      : "Data unavailable"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Total Txs Included</span>
                  <span className="font-mono">{formatInteger(m.totalTxIncluded)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Finalized / Unfinalized</span>
                  <span className="font-mono">
                    {m.finalizedBlocks} / {m.unfinalizedBlocks}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Solution Quality Score</span>
                  <span className="text-ink-muted">Data unavailable</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
