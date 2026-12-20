"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Blocks,
  Clock,
  Compass,
  Cpu,
  ExternalLink,
  FlaskConical,
  Gauge,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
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
  EmptyState,
  ErrorState,
  MetricCard,
  OriginBadge,
  Skeleton,
} from "@/components/ui/primitives";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { QMS_TESTNET, getExplorerBlockUrl } from "@/lib/qms/constants";
import {
  formatCompact,
  formatInteger,
  formatNumber,
  formatRelativeTime,
  formatTimestamp,
  shortenAddress,
} from "@/lib/qms/format";
import type { QmsOverviewPayload } from "@/lib/qms/types";

type DailyRange = "7d" | "14d" | "30d" | "all";
type BlockWindow = 20 | 50;

export function OverviewDashboard() {
  const { prefs, wsStatus } = usePreferences();
  const [data, setData] = useState<QmsOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dailyRange, setDailyRange] = useState<DailyRange>("14d");
  const [blockWindow, setBlockWindow] = useState<BlockWindow>(20);

  const load = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const params = new URLSearchParams();
        if (isManual) params.set("refresh", "1");
        if (prefs.customRpcUrl) params.set("rpc", prefs.customRpcUrl);
        const res = await fetch(`/api/qms/overview?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`API returned HTTP ${res.status}`);
        const json = (await res.json()) as QmsOverviewPayload;
        setData(json);
        setError(null);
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
    load(false);
  }, [load]);

  useEffect(() => {
    if (prefs.refreshIntervalSec <= 0) return;
    const id = setInterval(() => load(false), prefs.refreshIntervalSec * 1000);
    return () => clearInterval(id);
  }, [prefs.refreshIntervalSec, load]);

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
        gasPct: Number(b.gasUsedPct.toFixed(1)),
        interval: b.blockIntervalSec,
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
    return [...data.recentBlocks].slice(0, 10).reverse();
  }, [data]);

  const recentEvents = useMemo(() => {
    if (!data?.recentBlocks) return [];
    const items: Array<{ id: string; kind: string; title: string; detail: string; time: string; href: string }> = [];
    for (const blk of data.recentBlocks.slice(0, 10)) {
      if (blk.finality === "finalized" && blk.rewardBreakdown) {
        items.push({
          id: `fin-${blk.height}`,
          kind: "Finalized",
          title: `Block #${formatInteger(blk.height)} finalized`,
          detail: `Miner reward ${formatNumber(blk.rewardBreakdown.minerQms, 2)} QMS · Proof ${formatNumber(blk.rewardBreakdown.finalizationProofQms, 2)} QMS`,
          time: formatRelativeTime(blk.timestamp),
          href: `/explorer/${blk.height}`,
        });
      } else {
        items.push({
          id: `blk-${blk.height}`,
          kind: blk.finality === "unfinalized" ? "Unfinalized" : "Mined",
          title: `Block #${formatInteger(blk.height)} produced`,
          detail: `${blk.txCount} txs · Miner ${shortenAddress(blk.miner, 4)}${blk.difficultyIndexed ? ` · Diff ${formatInteger(blk.difficulty)}` : ""}`,
          time: formatRelativeTime(blk.timestamp),
          href: `/explorer/${blk.height}`,
        });
      }
      if (items.length >= 7) break;
    }
    return items;
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Option C: Editorial Showcase Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-brand-border bg-gradient-to-br from-[#FFF0F7] via-[#FFF9FC] to-white shadow-card">
        {/* Subtle lattice grid texture */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.35]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="qf-lattice" width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="1" fill="#EC4899" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#qf-lattice)" />
        </svg>

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 sm:p-8 items-center">
          {/* Left Editorial Copy */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-brand-border px-3 py-1 text-[11px] font-semibold text-ink shadow-[0_1px_2px_rgba(24,24,27,0.03)]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    data?.status.connected
                      ? "bg-emerald-500 animate-pulse"
                      : loading
                        ? "bg-brand animate-pulse"
                        : "bg-red-500"
                  }`}
                />
                {data?.status.connected ? "Live on QMS Testnet" : loading ? "Connecting…" : "RPC Unavailable"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft border border-brand-border px-2.5 py-1 text-[11px] font-mono font-semibold text-brand-deep">
                Chain {data?.status.chainId ?? QMS_TESTNET.chainId} · {QMS_TESTNET.releaseVersion}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 border border-brand-border px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                {wsStatus === "connected" ? "WebSocket newHeads" : "HTTP Polling"}
              </span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-[36px] leading-[1.12] font-semibold tracking-[-0.03em] text-ink">
                Useful Work Intelligence for{" "}
                <span className="text-brand-deep">QMS Network</span>
              </h1>
              <p className="mt-2.5 text-sm sm:text-[15px] text-ink-secondary max-w-xl leading-relaxed">
                Explore real Casimir PoUW blocks, verify hybrid post-quantum finality live,
                and run deterministic QUBO simulations — zero fabricated data.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link href="/explorer">
                <Button size="md">
                  <Compass className="h-4 w-4" />
                  Explore PoUW Blocks
                </Button>
              </Link>
              <Link href="/simulator">
                <Button variant="secondary" size="md">
                  <Sparkles className="h-4 w-4 text-brand-deep" />
                  Launch Simulator
                </Button>
              </Link>
              <Button variant="ghost" size="md" onClick={() => load(true)} disabled={refreshing}>
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Refreshing…" : "Refresh"}
              </Button>
            </div>
          </div>

          {/* Right High-Contrast Dark Telemetry Spotlight */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#18181B] text-white p-5 shadow-[0_14px_34px_rgba(24,24,27,0.18)] border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono uppercase tracking-[0.12em] text-zinc-400">
                  Live Finality Pulse
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {data?.status.safeEqualsFinalized ? "safe === finalized" : "Monitoring"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] text-zinc-400">Head Block</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-white">
                    {data?.status.latestBlock ? `#${formatInteger(data.status.latestBlock.number)}` : "—"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    {data?.status.latestBlock
                      ? `${data.status.latestBlock.txCount} txs · ${formatRelativeTime(data.status.latestBlock.timestamp)}`
                      : "Waiting for head…"}
                  </div>
                </div>
                <div className="border-l border-zinc-800 pl-4">
                  <div className="text-[11px] text-pink-300">Finalized (PQ)</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-pink-200">
                    {data?.status.finalizedBlock
                      ? `#${formatInteger(data.status.finalizedBlock.number)}`
                      : data?.stats?.finalizedBlockNumber
                        ? `#${formatInteger(data.stats.finalizedBlockNumber)}`
                        : "—"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    Lag: {data?.status.finalityLagBlocks ?? "—"} blocks
                  </div>
                </div>
              </div>

              {/* Finality indicator strip */}
              <div className="pt-3 border-t border-zinc-800/90 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                <span>
                  RPC:{" "}
                  <span className="font-mono text-zinc-200">
                    {data?.status.rpcLatencyMs !== null && data?.status.rpcLatencyMs !== undefined
                      ? `${data.status.rpcLatencyMs} ms`
                      : "—"}
                  </span>
                </span>
                <span>
                  Explorer:{" "}
                  <span className="font-mono text-zinc-200">
                    {data?.status.explorerLatencyMs !== null && data?.status.explorerLatencyMs !== undefined
                      ? `${data.status.explorerLatencyMs} ms`
                      : "—"}
                  </span>
                </span>
                <span className="font-mono text-zinc-500">
                  {data?.status.fetchedAt ? formatTimestamp(data.status.fetchedAt).replace(" UTC", "") : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && !data && <ErrorState message={error} onRetry={() => load(true)} />}

      {data && data.errors.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-800">
          Partial upstream warning: {data.errors.join(" · ")}
        </div>
      )}

      {/* Mempool-style Live Block Chain Strip */}
      {chainStripBlocks.length > 0 && (
        <section className="qf-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Blocks className="h-4 w-4 text-brand-deep" />
              <h2 className="text-sm font-semibold text-ink">Live QMS Block Chain Strip</h2>
              <span className="text-[11px] text-ink-muted hidden sm:inline">
                Click any block to inspect PoUW parameters &amp; rewards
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

          <div className="overflow-x-auto pb-1">
            <div className="flex items-stretch gap-2 min-w-max">
              {chainStripBlocks.map((blk, idx) => {
                const isFinal = blk.finality === "finalized";
                const isHead = idx === chainStripBlocks.length - 1;
                const fillPct = Math.min(100, Math.max(6, blk.gasUsedPct));
                return (
                  <React.Fragment key={blk.height}>
                    <Link
                      href={`/explorer/${blk.height}`}
                      className={`group relative w-[112px] rounded-xl border p-2.5 flex flex-col justify-between gap-2 overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-card ${
                        isHead
                          ? "bg-gradient-to-b from-brand-soft/80 to-white border-brand ring-1 ring-brand/25"
                          : isFinal
                            ? "bg-white border-emerald-200/80 hover:border-emerald-400"
                            : "bg-brand-light/70 border-brand-border hover:border-brand"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-semibold text-ink group-hover:text-brand-deep">
                          #{String(blk.height).slice(-5)}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isFinal ? "bg-emerald-500" : isHead ? "bg-brand animate-pulse" : "bg-brand/70"
                          }`}
                        />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-medium text-ink tabular-nums">
                          {blk.txCount} txs
                        </div>
                        <div className="text-[10px] font-mono text-ink-muted truncate">
                          {blk.difficultyIndexed ? `D:${formatInteger(blk.difficulty)}` : "Indexing…"}
                        </div>
                      </div>
                      {/* Subtle gas utilization bar */}
                      <div className="h-1 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isFinal ? "bg-emerald-500/80" : "bg-brand"}`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </Link>
                    {idx < chainStripBlocks.length - 1 && (
                      <div className="self-center h-[2px] w-2.5 bg-brand-border shrink-0" aria-hidden="true" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Primary KPI Grid */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <MetricCard
            label="Latest Block"
            value={data.status.latestBlock ? `#${formatInteger(data.status.latestBlock.number)}` : "Data unavailable"}
            subvalue={
              data.status.latestBlock
                ? `${data.status.latestBlock.txCount} txs · ${formatRelativeTime(data.status.latestBlock.timestamp)}`
                : "Waiting for RPC head"
            }
            source="QMS JSON-RPC"
            origin={data.status.latestBlock ? "live" : "unavailable"}
            icon={<Blocks className="h-4 w-4" />}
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
                ? "Verified: safe === finalized (Hybrid PQ)"
                : "Hybrid ML-DSA-44 + Ed25519"
            }
            source="QMS JSON-RPC"
            origin={data.status.finalizedBlock || data.stats?.finalizedBlockNumber ? "live" : "unavailable"}
            icon={<ShieldCheck className="h-4 w-4" />}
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
            subvalue={`Target: ${QMS_TESTNET.targetBlockTimeSeconds}.0 s (Casimir adjustment)`}
            source={data.stats?.averageBlockTimeMs ? "QMSscan /stats" : "Sample delta"}
            origin={data.stats?.averageBlockTimeMs ? "live" : "computed"}
            icon={<Clock className="h-4 w-4" />}
          />
          <MetricCard
            label="Avg PoUW Difficulty"
            value={
              data.sampleMeta.avgDifficulty !== null
                ? formatNumber(data.sampleMeta.avgDifficulty, 0)
                : "Data unavailable"
            }
            subvalue={`Expected chunks (last ${data.sampleMeta.blocksSampled} blocks)`}
            source="Computed sample"
            origin={data.sampleMeta.avgDifficulty !== null ? "computed" : "unavailable"}
            icon={<Cpu className="h-4 w-4" />}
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
            icon={<Activity className="h-4 w-4" />}
            sparkline={dailySparkline}
          />
          <MetricCard
            label="Active Miners (Sample)"
            value={data.miners.length > 0 ? String(data.miners.length) : "Data unavailable"}
            subvalue={`Distinct producers in last ${data.sampleMeta.blocksSampled} blocks`}
            source="Computed sample"
            origin={data.miners.length > 0 ? "computed" : "unavailable"}
            icon={<Zap className="h-4 w-4" />}
          />
          <MetricCard
            label="Network Utilization"
            value={
              data.stats?.networkUtilizationPct !== null && data.stats?.networkUtilizationPct !== undefined
                ? `${data.stats.networkUtilizationPct.toFixed(2)}%`
                : "Data unavailable"
            }
            subvalue={
              data.stats?.totalAddresses
                ? `${formatCompact(data.stats.totalAddresses)} total addresses`
                : "Gas utilization across blocks"
            }
            source="QMSscan /stats"
            origin={data.stats?.networkUtilizationPct !== null ? "live" : "unavailable"}
            icon={<Gauge className="h-4 w-4" />}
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
                ? `Slow ${data.stats?.gasPrices.slow} · Fast ${data.stats?.gasPrices.fast} Gwei`
                : "Paid in native QMS"
            }
            source="QMSscan /stats"
            origin="live"
            icon={<Activity className="h-4 w-4" />}
          />
        </div>
      ) : null}

      {/* Bento Feature Showcase Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/explorer"
          className="group qf-card p-5 flex flex-col justify-between gap-4 hover:border-brand hover:-translate-y-0.5 transition-all"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="h-9 w-9 rounded-xl bg-brand-soft border border-brand-border text-brand-deep flex items-center justify-center">
                <Compass className="h-4.5 w-4.5" />
              </div>
              <OriginBadge origin="live" label="QMS v1" />
            </div>
            <h3 className="text-sm font-semibold text-ink group-hover:text-brand-deep transition-colors">
              PoUW Block &amp; QUBO Explorer
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Inspect Casimir difficulty, winning nonces, EIP-4895 reward withdrawals, and v1 vs. v2 data availability.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-deep">
            Open Explorer <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <Link
          href="/security"
          className="group qf-card p-5 flex flex-col justify-between gap-4 hover:border-brand hover:-translate-y-0.5 transition-all"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="h-4.5 w-4.5" />
              </div>
              <OriginBadge origin="confirmed" label="ML-DSA-44 + Ed25519" />
            </div>
            <h3 className="text-sm font-semibold text-ink group-hover:text-brand-deep transition-colors">
              Quantum Security Lab
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Interactive 4-layer protocol stack, live finality tag invariant checks, and honest threat-model boundaries.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-deep">
            Inspect Architecture <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <Link
          href="/simulator"
          className="group qf-card p-5 flex flex-col justify-between gap-4 hover:border-brand hover:-translate-y-0.5 transition-all"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="h-9 w-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center">
                <FlaskConical className="h-4.5 w-4.5" />
              </div>
              <OriginBadge origin="simulation" label="LOCAL SIM" />
            </div>
            <h3 className="text-sm font-semibold text-ink group-hover:text-brand-deep transition-colors">
              Deterministic Work Simulator
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Run Portfolio QUBO annealing, Route 2-opt, Exact DP allocation, and Job Scheduling with A/B comparison.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-deep">
            Launch Playground <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">Historical Daily Transactions</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Verified daily transaction counts · Source: QMSscan{" "}
                <code className="font-mono text-[11px] bg-brand-light border border-brand-border/80 rounded px-1 py-0.5 text-brand-deep">
                  /stats/charts/transactions
                </code>
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-surface-tint border border-brand-border p-0.5">
              {(["7d", "14d", "30d", "all"] as DailyRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setDailyRange(range)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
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
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={filteredDaily} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="qfPinkArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EC4899" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#FCE7F3" stopOpacity={0.04} />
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
                    contentStyle={{
                      backgroundColor: "#18181B",
                      borderColor: "#27272A",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#FFFFFF",
                      boxShadow: "0 8px 24px rgba(24,24,27,0.18)",
                    }}
                    itemStyle={{ color: "#FCE7F3" }}
                    labelStyle={{ color: "#A1A1AA", marginBottom: "2px" }}
                    formatter={(value: number) => [formatInteger(value), "Transactions"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="transactionsCount"
                    stroke="#DB2777"
                    strokeWidth={2.2}
                    fill="url(#qfPinkArea)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-ink-secondary">
              {loading ? <Skeleton className="w-full h-full" /> : "Data unavailable"}
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">PoUW Difficulty (Recent Blocks)</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Expected solver chunks per block
                {pendingDiffCount > 0 ? ` · ${pendingDiffCount} unindexed head block${pendingDiffCount > 1 ? "s" : ""} excluded` : ""}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-surface-tint border border-brand-border p-0.5">
              {([20, 50] as BlockWindow[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setBlockWindow(w)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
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
            <div className="h-64 w-full">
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
                    contentStyle={{
                      backgroundColor: "#18181B",
                      borderColor: "#27272A",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#FFFFFF",
                      boxShadow: "0 8px 24px rgba(24,24,27,0.18)",
                    }}
                    itemStyle={{ color: "#FCE7F3" }}
                    labelStyle={{ color: "#A1A1AA", marginBottom: "2px" }}
                    labelFormatter={(v) => `Block #${formatInteger(Number(v))}`}
                    formatter={(value: number) => [formatInteger(value), "Difficulty (chunks)"]}
                  />
                  <Bar dataKey="difficulty" fill="#EC4899" radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-ink-secondary">
              {loading ? <Skeleton className="w-full h-full" /> : "Data unavailable"}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Split: Recent PoUW Blocks + Latest Events */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-brand-border flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">Recent PoUW Block Activity</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                QMS v1 randomly generated QUBO consensus blocks · Click any block to inspect
              </p>
            </div>
            <Link
              href="/explorer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-deep hover:underline shrink-0"
            >
              PoUW Explorer <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data && data.recentBlocks.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-tint text-[11px] uppercase tracking-wider text-ink-muted border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Block</th>
                    <th className="px-4 py-2.5 text-left font-medium">Finality</th>
                    <th className="px-4 py-2.5 text-left font-medium">Miner</th>
                    <th className="px-4 py-2.5 text-right font-medium">Difficulty</th>
                    <th className="px-4 py-2.5 text-right font-medium">Txs</th>
                    <th className="px-4 py-2.5 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60">
                  {data.recentBlocks.slice(0, 8).map((blk) => (
                    <tr key={blk.height} className="hover:bg-brand-light/45 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs">
                        <Link
                          href={`/explorer/${blk.height}`}
                          className="font-semibold text-brand-deep hover:underline"
                        >
                          #{formatInteger(blk.height)}
                        </Link>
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
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink">
                        <Link
                          href={`/solvers?address=${blk.miner}`}
                          className="hover:text-brand-deep"
                        >
                          {shortenAddress(blk.miner, 4)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {blk.difficultyIndexed ? (
                          formatInteger(blk.difficulty)
                        ) : (
                          <span className="text-ink-muted">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums">{blk.txCount}</td>
                      <td className="px-4 py-3 text-right text-xs text-ink-secondary whitespace-nowrap">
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
                  description="QMSscan explorer did not return block records. Retry in a moment."
                />
              )}
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Latest Network Events</h2>
              <p className="text-xs text-ink-secondary mt-0.5">Derived from live blocks</p>
            </div>
            {data?.status.latestBlock && (
              <a
                href={getExplorerBlockUrl(data.status.latestBlock.number)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-ink-secondary hover:text-brand-deep"
                title="Open QMSscan"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="divide-y divide-brand-border/60">
            {recentEvents.length > 0 ? (
              recentEvents.map((ev) => (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="block py-2.5 first:pt-1 hover:bg-brand-light/50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink">{ev.title}</span>
                    <span className="text-[11px] text-ink-muted shrink-0">{ev.time}</span>
                  </div>
                  <div className="text-[11.5px] text-ink-secondary mt-0.5 truncate">{ev.detail}</div>
                </Link>
              ))
            ) : loading ? (
              <Skeleton className="h-48" />
            ) : (
              <div className="py-8 text-center text-xs text-ink-secondary">No recent events.</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
