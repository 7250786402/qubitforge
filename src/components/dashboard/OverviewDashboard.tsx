"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Blocks,
  Clock,
  Cpu,
  ExternalLink,
  Gauge,
  RefreshCw,
  ShieldCheck,
  Zap,
  ArrowDownToLine,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  Card,
  DARK_TOOLTIP_PROPS,
  EmptyState,
  ErrorState,
  MetricCard,
  Skeleton,
} from "@/components/ui/primitives";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { QMS_TESTNET, getExplorerBlockUrl } from "@/lib/qms/constants";
import {
  formatCompact,
  formatInteger,
  formatNumber,
  formatQms,
  formatRelativeTime,
  formatTimestamp,
  shortenAddress,
} from "@/lib/qms/format";
import type { QmsOverviewPayload, QmsWithdrawalItem } from "@/lib/qms/types";

type DailyRange = "7d" | "14d" | "30d" | "all";
type BlockWindow = 20 | 50;

export function OverviewDashboard() {
  const { prefs, wsStatus } = usePreferences();
  const [data, setData] = useState<QmsOverviewPayload | null>(null);
  const [withdrawals, setWithdrawals] = useState<QmsWithdrawalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dailyRange, setDailyRange] = useState<DailyRange>("14d");
  const [blockWindow, setBlockWindow] = useState<BlockWindow>(20);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const load = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const params = new URLSearchParams();
        if (isManual) params.set("refresh", "1");
        if (prefs.customRpcUrl) params.set("rpc", prefs.customRpcUrl);

        const [ovRes, wdRes] = await Promise.allSettled([
          fetch(`/api/qms/overview?${params.toString()}`, { cache: "no-store" }),
          fetch(`/api/qms/withdrawals${isManual ? "?refresh=1" : ""}`, { cache: "no-store" }),
        ]);

        if (ovRes.status === "fulfilled" && ovRes.value.ok) {
          const json = (await ovRes.value.json()) as QmsOverviewPayload;
          setData(json);
          setError(null);
        } else {
          throw new Error("Overview API failed");
        }

        if (wdRes.status === "fulfilled" && wdRes.value.ok) {
          const wdJson = (await wdRes.value.json()) as { withdrawals?: QmsWithdrawalItem[] };
          setWithdrawals(Array.isArray(wdJson.withdrawals) ? wdJson.withdrawals : []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load QMS overview");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [prefs.customRpcUrl]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (prefs.refreshIntervalSec <= 0) return;
    const id = setInterval(() => void load(false), prefs.refreshIntervalSec * 1000);
    return () => clearInterval(id);
  }, [prefs.refreshIntervalSec, load]);

  // 1-second ticker for live head block age
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const headAgeSec = useMemo(() => {
    const ts = data?.status.latestBlock?.timestamp;
    if (!ts) return null;
    const diff = Math.floor((nowMs - ts * 1000) / 1000);
    return diff >= 0 ? diff : 0;
  }, [data?.status.latestBlock?.timestamp, nowMs]);

  const filteredDaily = useMemo(() => {
    if (!data?.dailyTransactions) return [];
    const arr = data.dailyTransactions;
    if (dailyRange === "7d") return arr.slice(-7);
    if (dailyRange === "14d") return arr.slice(-14);
    if (dailyRange === "30d") return arr.slice(-30);
    return arr;
  }, [data, dailyRange]);

  const blockChartData = useMemo(() => {
    if (!data?.recentBlocks) return [];
    return [...data.recentBlocks]
      .slice(0, blockWindow)
      .filter((b) => b.difficultyIndexed)
      .reverse()
      .map((b) => ({
        height: b.height,
        label: `#${b.height}`,
        difficulty: b.difficulty,
        txCount: b.txCount,
      }));
  }, [data, blockWindow]);

  const pendingDiffCount = useMemo(() => {
    if (!data?.recentBlocks) return 0;
    return data.recentBlocks.slice(0, blockWindow).filter((b) => !b.difficultyIndexed).length;
  }, [data, blockWindow]);

  const dailySparkline = useMemo(
    () => (data?.dailyTransactions ?? []).slice(-14).map((d) => d.transactionsCount),
    [data]
  );

  const diffSparkline = useMemo(
    () => blockChartData.map((d) => d.difficulty),
    [blockChartData]
  );

  const chainStripBlocks = useMemo(() => {
    if (!data?.recentBlocks) return [];
    return [...data.recentBlocks].slice(0, 9).reverse();
  }, [data]);

  return (
    <div className="space-y-5">
      {/* Compact Data-First Protocol Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-ink">
              QMS Network Overview
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-brand-border px-2.5 py-0.5 text-[11px] font-mono text-ink">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  data?.status.connected ? "bg-emerald-500 animate-pulse" : loading ? "bg-brand" : "bg-red-500"
                }`}
              />
              Chain {data?.status.chainId ?? QMS_TESTNET.chainId}
            </span>
            <span className="inline-flex items-center rounded-full bg-brand-light border border-brand-border px-2.5 py-0.5 text-[11px] font-mono text-brand-deep">
              {wsStatus === "connected" ? "WS live" : "HTTP poll"}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            Live telemetry from <code className="font-mono text-[11px] text-ink">rpc.testnet.qms.finance</code> and QMSscan v2
            {data?.status.fetchedAt ? ` · Updated ${formatTimestamp(data.status.fetchedAt)}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-3 rounded-lg bg-[#18181B] text-white px-3 py-1.5 text-[11.5px] font-mono border border-zinc-800">
            <span>
              <span className="text-zinc-400 mr-1">RPC</span>
              {data?.status.rpcLatencyMs !== null && data?.status.rpcLatencyMs !== undefined
                ? `${data.status.rpcLatencyMs}ms`
                : "n/a"}
            </span>
            <span className="h-3 w-px bg-zinc-700" />
            <span>
              <span className="text-zinc-400 mr-1">Lag</span>
              {data?.status.finalityLagBlocks ?? "n/a"}b
            </span>
            <span className="h-3 w-px bg-zinc-700" />
            <span className={data?.status.safeEqualsFinalized ? "text-emerald-400" : "text-zinc-300"}>
              {data?.status.safeEqualsFinalized ? "safe===final" : "checking"}
            </span>
            {headAgeSec !== null && (
              <>
                <span className="h-3 w-px bg-zinc-700" />
                <span className="text-pink-300 tabular-nums">{headAgeSec}s ago</span>
              </>
            )}
          </div>

          <Button size="sm" onClick={() => void load(true)} disabled={refreshing}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Syncing" : "Refresh"}
          </Button>
        </div>
      </div>

      {error && !data && <ErrorState message={error} onRetry={() => void load(true)} />}

      {data && data.errors.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-800">
          Upstream notice: {data.errors.join(" · ")}
        </div>
      )}

      {/* Full-Digit Live QMS Block Chain Strip */}
      <section className="qf-card p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <Blocks className="h-3.5 w-3.5 text-brand-deep" />
            <span>Recent Chain Head</span>
            <span className="font-normal text-ink-muted hidden sm:inline">
              Select a block to inspect Casimir parameters &amp; EIP-4895 payouts
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Finalized
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand" /> Unfinalized
            </span>
          </div>
        </div>

        {chainStripBlocks.length > 0 ? (
          <div className="overflow-x-auto pb-1">
            <div className="flex items-stretch gap-1.5 min-w-max">
              {chainStripBlocks.map((blk, idx) => {
                const isFinal = blk.finality === "finalized";
                const isHead = idx === chainStripBlocks.length - 1;
                const fillPct = Math.min(100, Math.max(6, blk.gasUsedPct));
                return (
                  <React.Fragment key={blk.height}>
                    <Link
                      href={`/explorer/${blk.height}`}
                      className={`group w-[124px] rounded-lg border px-2.5 py-2 flex flex-col justify-between gap-1.5 transition-colors ${
                        isHead
                          ? "bg-brand-light border-brand-deep"
                          : isFinal
                            ? "bg-white border-emerald-200 hover:border-emerald-400"
                            : "bg-surface-canvas border-brand-border hover:border-brand"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-semibold text-ink group-hover:text-brand-deep tabular-nums">
                          #{formatInteger(blk.height)}
                        </span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            isFinal ? "bg-emerald-500" : isHead ? "bg-brand animate-pulse" : "bg-brand/70"
                          }`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] text-ink-secondary tabular-nums">
                        <span>{blk.txCount} txs</span>
                        <span className="font-mono text-ink-muted">
                          {blk.difficultyIndexed ? formatInteger(blk.difficulty) : "idx..."}
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isFinal ? "bg-emerald-500" : "bg-brand-deep"}`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </Link>
                    {idx < chainStripBlocks.length - 1 && (
                      <div className="self-center h-[1.5px] w-2 bg-brand-border shrink-0" aria-hidden="true" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ) : (
          <Skeleton className="h-16" />
        )}
      </section>

      {/* Primary KPI Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <MetricCard
            label="Latest Block"
            value={data.status.latestBlock ? `#${formatInteger(data.status.latestBlock.number)}` : "Data unavailable"}
            subvalue={
              data.status.latestBlock
                ? `${data.status.latestBlock.txCount} txs · ${headAgeSec !== null ? `${headAgeSec}s ago` : formatRelativeTime(data.status.latestBlock.timestamp)}`
                : "Waiting for RPC head"
            }
            source="QMS JSON-RPC"
            origin={data.status.latestBlock ? "live" : "unavailable"}
            icon={<Blocks className="h-3.5 w-3.5" />}
          />
          <MetricCard
            label="Finalized Block"
            value={
              data.status.finalizedBlock
                ? `#${formatInteger(data.status.finalizedBlock.number)}`
                : data.stats?.finalizedBlockNumber
                  ? `#${formatInteger(data.stats.finalizedBlockNumber)}`
                  : "Data unavailable"
            }
            subvalue={
              data.status.safeEqualsFinalized
                ? "safe === finalized (ML-DSA-44 + Ed25519)"
                : "Hybrid PQ finality layer"
            }
            source="QMS JSON-RPC"
            origin={data.status.finalizedBlock || data.stats?.finalizedBlockNumber ? "live" : "unavailable"}
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
          />
          <MetricCard
            label="Avg Block Time"
            value={
              data.stats?.averageBlockTimeMs
                ? `${(data.stats.averageBlockTimeMs / 1000).toFixed(2)} s`
                : data.sampleMeta.avgIntervalSec !== null
                  ? `${data.sampleMeta.avgIntervalSec.toFixed(2)} s`
                  : "Data unavailable"
            }
            subvalue={`Target ${QMS_TESTNET.targetBlockTimeSeconds}.0 s (Casimir)`}
            source={data.stats?.averageBlockTimeMs ? "QMSscan /stats" : "Sample delta"}
            origin={data.stats?.averageBlockTimeMs ? "live" : "computed"}
            icon={<Clock className="h-3.5 w-3.5" />}
          />
          <MetricCard
            label="Avg Difficulty"
            value={
              data.sampleMeta.avgDifficulty !== null
                ? formatNumber(data.sampleMeta.avgDifficulty, 0)
                : "Data unavailable"
            }
            subvalue={`Chunks (last ${data.sampleMeta.blocksSampled} blocks)`}
            source="Sample"
            origin={data.sampleMeta.avgDifficulty !== null ? "computed" : "unavailable"}
            icon={<Cpu className="h-3.5 w-3.5" />}
            sparkline={diffSparkline}
          />
          <MetricCard
            label="Total Transactions"
            value={data.stats?.totalTransactions ? formatCompact(data.stats.totalTransactions) : "Data unavailable"}
            subvalue={
              data.stats?.transactionsToday
                ? `${formatInteger(data.stats.transactionsToday)} today`
                : "Daily count unavailable"
            }
            source="QMSscan /stats"
            origin={data.stats?.totalTransactions ? "live" : "unavailable"}
            icon={<Activity className="h-3.5 w-3.5" />}
            sparkline={dailySparkline}
          />
          <MetricCard
            label="Active Miners"
            value={data.miners.length > 0 ? String(data.miners.length) : "Data unavailable"}
            subvalue={`Unique in last ${data.sampleMeta.blocksSampled} blocks`}
            source="Sample"
            origin={data.miners.length > 0 ? "computed" : "unavailable"}
            icon={<Zap className="h-3.5 w-3.5" />}
          />
          <MetricCard
            label="Utilization"
            value={
              data.stats?.networkUtilizationPct !== null && data.stats?.networkUtilizationPct !== undefined
                ? `${data.stats.networkUtilizationPct.toFixed(2)}%`
                : "Data unavailable"
            }
            subvalue={
              data.stats?.totalAddresses
                ? `${formatCompact(data.stats.totalAddresses)} total addresses`
                : "Block gas usage"
            }
            source="QMSscan /stats"
            origin={data.stats?.networkUtilizationPct !== null ? "live" : "unavailable"}
            icon={<Gauge className="h-3.5 w-3.5" />}
          />
          <MetricCard
            label="Gas Price (Avg)"
            value={
              data.stats?.gasPrices.average !== null && data.stats?.gasPrices.average !== undefined
                ? `${data.stats.gasPrices.average} Gwei`
                : data.status.gasPriceGwei !== null
                  ? `${data.status.gasPriceGwei} Gwei`
                  : "Data unavailable"
            }
            subvalue={
              data.stats?.gasPrices.slow !== null && data.stats?.gasPrices.fast !== null
                ? `Slow ${data.stats?.gasPrices.slow} / Fast ${data.stats?.gasPrices.fast} Gwei`
                : "Native QMS"
            }
            source="QMSscan /stats"
            origin="live"
            icon={<Activity className="h-3.5 w-3.5" />}
          />
        </div>
      ) : null}

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Daily Transactions</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                QMSscan <code className="font-mono text-[11px] text-ink">/stats/charts/transactions</code>
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-surface-tint border border-brand-border p-0.5">
              {(["7d", "14d", "30d", "all"] as DailyRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setDailyRange(range)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    dailyRange === range
                      ? "bg-white text-brand-deep shadow-sm"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {range === "all" ? "All" : range.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {filteredDaily.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={filteredDaily} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="qfPinkArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#DB2777" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#FCE7F3" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBD4E1" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    tickFormatter={(v: string) => v.slice(5)}
                    axisLine={{ stroke: "#EBD4E1" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    tickFormatter={(v: number) => formatCompact(v)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    {...DARK_TOOLTIP_PROPS}
                    formatter={(value: number) => [formatInteger(value), "Transactions"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="transactionsCount"
                    stroke="#DB2777"
                    strokeWidth={2}
                    fill="url(#qfPinkArea)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-ink-secondary">
              {loading ? <Skeleton className="w-full h-full" /> : "Data unavailable"}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">PoUW Difficulty (Recent Indexed Blocks)</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Expected solver chunks
                {pendingDiffCount > 0 ? ` · ${pendingDiffCount} unindexed head excluded` : ""}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-surface-tint border border-brand-border p-0.5">
              {([20, 50] as BlockWindow[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setBlockWindow(w)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                    blockWindow === w
                      ? "bg-white text-brand-deep shadow-sm"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {w} blocks
                </button>
              ))}
            </div>
          </div>

          {blockChartData.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={blockChartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EBD4E1" vertical={false} />
                  <XAxis
                    dataKey="height"
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    tickFormatter={(v: number) => `#${String(v).slice(-3)}`}
                    axisLine={{ stroke: "#EBD4E1" }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={["auto", "auto"]}
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(252, 231, 243, 0.45)" }}
                    {...DARK_TOOLTIP_PROPS}
                    labelFormatter={(v) => `Block #${formatInteger(Number(v))}`}
                    formatter={(value: number) => [formatInteger(value), "Difficulty (chunks)"]}
                  />
                  <Bar dataKey="difficulty" fill="#DB2777" radius={[3, 3, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-ink-secondary">
              {loading ? <Skeleton className="w-full h-full" /> : "Data unavailable"}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Data Split: Recent Blocks + Live EIP-4895 Withdrawals Payouts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2 p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-brand-border flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Recent Consensus Blocks</h2>
              <p className="text-[11.5px] text-ink-secondary">Casimir PoUW random QUBO instances (v1)</p>
            </div>
            <Link
              href="/explorer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-deep hover:underline shrink-0"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data && data.recentBlocks.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-tint text-[11px] uppercase tracking-wider text-ink-muted border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Block</th>
                    <th className="px-4 py-2.5 text-left font-medium">Finality</th>
                    <th className="px-4 py-2.5 text-left font-medium">Miner</th>
                    <th className="px-4 py-2.5 text-right font-medium">Difficulty</th>
                    <th className="px-4 py-2.5 text-right font-medium">Txs</th>
                    <th className="px-4 py-2.5 text-right font-medium">Age</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60">
                  {data.recentBlocks.slice(0, 9).map((blk) => (
                    <tr key={blk.height} className="hover:bg-brand-light/45 transition-colors">
                      <td className="px-4 py-2.5 font-mono">
                        <Link
                          href={`/explorer/${blk.height}`}
                          className="font-semibold text-brand-deep hover:underline"
                        >
                          #{formatInteger(blk.height)}
                        </Link>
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
                      </td>
                      <td className="px-4 py-2.5 font-mono text-ink">
                        <Link href={`/solvers?address=${blk.miner}`} className="hover:text-brand-deep">
                          {shortenAddress(blk.miner, 4)}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {blk.difficultyIndexed ? (
                          formatInteger(blk.difficulty)
                        ) : (
                          <span className="text-ink-muted">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{blk.txCount}</td>
                      <td className="px-4 py-2.5 text-right text-ink-secondary whitespace-nowrap">
                        {formatRelativeTime(blk.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              {loading ? (
                <Skeleton className="h-48" />
              ) : (
                <EmptyState
                  title="No recent blocks available"
                  description="QMSscan explorer did not return block records. Retry shortly."
                />
              )}
            </div>
          )}
        </Card>

        {/* Real Live EIP-4895 Reward Payouts Feed */}
        <Card className="p-0 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-brand-border flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink flex items-center gap-1.5">
                <ArrowDownToLine className="h-3.5 w-3.5 text-brand-deep" />
                Live Reward Payouts
              </h2>
              <p className="text-[11.5px] text-ink-secondary">EIP-4895 withdrawals</p>
            </div>
            {data?.status.latestBlock && (
              <a
                href={getExplorerBlockUrl(data.status.latestBlock.number)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink-muted hover:text-brand-deep"
                title="Open QMSscan"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="divide-y divide-brand-border/60 flex-1">
            {withdrawals.length > 0 ? (
              withdrawals.slice(0, 8).map((w) => (
                <div key={w.index} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-brand-light/40 transition-colors">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {w.blockNumber ? (
                        <Link
                          href={`/explorer/${w.blockNumber}`}
                          className="font-mono font-semibold text-brand-deep hover:underline"
                        >
                          #{formatInteger(w.blockNumber)}
                        </Link>
                      ) : (
                        <span className="font-mono text-ink-muted">#{w.index}</span>
                      )}
                      <span className="font-mono text-[11px] text-ink-secondary truncate">
                        → {shortenAddress(w.receiver, 4)}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-ink-muted mt-0.5">
                      {w.timestamp ? formatRelativeTime(w.timestamp) : `Index ${w.index}`}
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-ink tabular-nums shrink-0">
                    +{formatQms(w.amountQms, 2)}
                  </span>
                </div>
              ))
            ) : loading ? (
              <div className="p-4">
                <Skeleton className="h-48" />
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-ink-secondary">Data unavailable.</div>
            )}
          </div>
          <div className="px-4 py-2 border-t border-brand-border bg-surface-tint text-[10.5px] text-ink-muted">
            Source: QMSscan <code className="font-mono">/api/v2/withdrawals</code>
          </div>
        </Card>
      </div>
    </div>
  );
}
