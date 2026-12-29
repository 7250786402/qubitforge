"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FilePlus2,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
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
  OriginBadge,
  SectionHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { useStore } from "@/components/providers/StoreProvider";
import { QMS_TESTNET } from "@/lib/qms/constants";
import { csvEscape, formatInteger, formatNumber, formatQms } from "@/lib/qms/format";
import type { QmsOverviewPayload, QmsRewardSampleItem } from "@/lib/qms/types";

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function NetworkResearchView() {
  const { store, createNote, updateNote, deleteNote, saveReport } = useStore();
  const [data, setData] = useState<QmsOverviewPayload | null>(null);
  const [rewardSamples, setRewardSamples] = useState<QmsRewardSampleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<"7d" | "14d" | "30d" | "all">("30d");

  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("research, pouw");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    try {
      const qs = refresh ? "?refresh=1" : "";
      const [ovRes, rwRes] = await Promise.allSettled([
        fetch(`/api/qms/overview${qs}`, { cache: "no-store" }),
        fetch(`/api/qms/rewards${qs}`, { cache: "no-store" }),
      ]);
      if (ovRes.status === "fulfilled" && ovRes.value.ok) {
        const json = (await ovRes.value.json()) as QmsOverviewPayload;
        setData(json);
        setError(null);
      } else {
        throw new Error("Overview API failed");
      }
      if (rwRes.status === "fulfilled" && rwRes.value.ok) {
        const rwJson = (await rwRes.value.json()) as { samples?: QmsRewardSampleItem[] };
        setRewardSamples(Array.isArray(rwJson.samples) ? rwJson.samples : []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load research metrics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const dailySlice = useMemo(() => {
    if (!data?.dailyTransactions) return [];
    const arr = data.dailyTransactions;
    if (range === "7d") return arr.slice(-7);
    if (range === "14d") return arr.slice(-14);
    if (range === "30d") return arr.slice(-30);
    return arr;
  }, [data, range]);

  const blockTrends = useMemo(() => {
    if (!data?.recentBlocks) return [];
    return [...data.recentBlocks]
      .sort((a, b) => a.height - b.height)
      .map((b) => ({
        height: b.height,
        label: `#${String(b.height).slice(-3)}`,
        difficulty: b.difficultyIndexed ? b.difficulty : null,
        intervalSec: b.blockIntervalSec,
        txCount: b.txCount,
      }));
  }, [data]);

  const economicsSummary = useMemo(() => {
    if (rewardSamples.length === 0) return null;
    return {
      sampledRewardBlocks: rewardSamples.length,
      minerTotal: rewardSamples.reduce((s, b) => s + b.minerQms, 0),
      proofTotal: rewardSamples.reduce((s, b) => s + b.proofQms, 0),
      burntTotal: rewardSamples.reduce((s, b) => s + b.burntQms, 0),
      finalizationTotal: rewardSamples.reduce((s, b) => s + b.finalizationQms, 0),
    };
  }, [rewardSamples]);

  const handleSaveSnapshotReport = async () => {
    if (!data) return;
    await saveReport({
      title: `QMS Testnet Snapshot (#${data.sampleMeta.fromHeight ?? "?"}–#${data.sampleMeta.toHeight ?? "?"})`,
      reportType: "difficulty_analysis",
      source: "QMSscan v2 API & QMS JSON-RPC",
      metrics: {
        chainId: data.status.chainId,
        latestBlock: data.status.latestBlock?.number ?? null,
        finalizedBlock: data.status.finalizedBlock?.number ?? null,
        avgDifficultyChunks: data.sampleMeta.avgDifficulty,
        avgIntervalSec: data.sampleMeta.avgIntervalSec,
        totalTransactions: data.stats?.totalTransactions ?? null,
        transactionsToday: data.stats?.transactionsToday ?? null,
      },
      rows: data.recentBlocks.map((b) => ({
        height: b.height,
        finality: b.finality,
        difficulty: b.difficultyIndexed ? b.difficulty : null,
        intervalSec: b.blockIntervalSec,
        miner: b.miner,
        txCount: b.txCount,
        gasUsedPct: b.gasUsedPct,
      })),
    });
    setStatusMsg("Snapshot saved to Activity & History.");
  };

  const handleExportCsv = () => {
    if (!data) return;
    const header = "height,timestamp,finality,difficulty,interval_sec,miner,tx_count,gas_used_pct\n";
    const body = data.recentBlocks
      .map((b) =>
        [
          b.height,
          csvEscape(b.timestamp),
          b.finality,
          b.difficultyIndexed ? b.difficulty : "",
          b.blockIntervalSec ?? "",
          b.miner,
          b.txCount,
          b.gasUsedPct.toFixed(2),
        ].join(",")
      )
      .join("\n");
    downloadFile(header + body, "qms-network-research-blocks.csv", "text/csv");
  };

  const handleExportJson = () => {
    if (!data) return;
    downloadFile(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          source: "QMS Testnet RPC + QMSscan v2 API",
          sampleMeta: data.sampleMeta,
          stats: data.stats,
          miners: data.miners,
          recentBlocks: data.recentBlocks,
          dailyTransactions: data.dailyTransactions,
        },
        null,
        2
      ),
      "qms-network-research.json",
      "application/json"
    );
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    const tags = noteTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    if (editingNoteId) {
      await updateNote({ id: editingNoteId, title: noteTitle.trim(), content: noteContent.trim(), tags });
      setStatusMsg("Research note updated.");
    } else {
      await createNote({ title: noteTitle.trim(), content: noteContent.trim(), tags });
      setStatusMsg("Research note saved.");
    }
    setNoteTitle("");
    setNoteContent("");
    setEditingNoteId(null);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Network Research"
        description="Verified historical activity, difficulty and block-interval analysis, useful-work economics, downloadable datasets, and research notes."
        badge={<OriginBadge origin="live" label="Verified Historical Data" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={handleExportCsv} disabled={!data}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportJson} disabled={!data}>
              <Download className="h-3.5 w-3.5" /> JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={handleSaveSnapshotReport} disabled={!data}>
              <Save className="h-3.5 w-3.5" /> Save Snapshot
            </Button>
            <Button size="sm" onClick={() => load(true)} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        }
      />

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {statusMsg}
        </div>
      )}

      {error && !data && <ErrorState message={error} onRetry={() => load(true)} />}

      {/* Trend Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Block Interval vs 10s Target</h2>
              <p className="text-xs text-ink-secondary">
                Casimir adjusts PoUW difficulty after every block to hold average block time at 10 s.
              </p>
            </div>
            <OriginBadge origin="computed" label="Sample Deltas" />
          </div>
          {blockTrends.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={blockTrends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE8" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#71717A" }} axisLine={{ stroke: "#F1DCE8" }} />
                  <YAxis tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11, fill: "#71717A" }} axisLine={false} />
                  <Tooltip {...DARK_TOOLTIP_PROPS} />
                  <ReferenceLine y={QMS_TESTNET.targetBlockTimeSeconds} stroke="#DB2777" strokeDasharray="4 4" label={{ value: "10s target", position: "insideTopRight", fill: "#DB2777", fontSize: 10 }} />
                  <Line type="monotone" dataKey="intervalSec" stroke="#EC4899" strokeWidth={2} dot={{ r: 2 }} connectNulls name="Interval (s)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Skeleton className="h-60" />
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Historical Daily Transaction Trend</h2>
              <p className="text-xs text-ink-secondary">
                Verified daily transactions from QMSscan{" "}
                <code className="font-mono text-[11px] bg-brand-light border border-brand-border/80 rounded px-1 py-0.5 text-brand-deep">
                  /stats/charts/transactions
                </code>.
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-brand-light border border-brand-border p-0.5">
              {(["7d", "14d", "30d", "all"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md ${
                    range === r ? "bg-white text-brand-deep shadow-sm" : "text-ink-secondary"
                  }`}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          {dailySlice.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySlice} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE8" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(v: string) => v.slice(5)} tick={{ fontSize: 11, fill: "#71717A" }} axisLine={{ stroke: "#F1DCE8" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#71717A" }} axisLine={false} />
                  <Tooltip {...DARK_TOOLTIP_PROPS} />
                  <Area type="monotone" dataKey="transactionsCount" stroke="#DB2777" fill="#FCE7F3" strokeWidth={2} name="Transactions" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Skeleton className="h-60" />
          )}
        </Card>
      </div>

      {/* Useful-Work Economics Explainer + Live Testnet Reward Policy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card tinted className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Useful-Work Economics Model</h2>
            <OriginBadge origin="confirmed" label="Docs Spec" />
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">
            QMS reduces the inflationary cost of Proof-of-Work security by giving miners a dual revenue stream:
          </p>
          <div className="space-y-2 text-xs">
            <div className="rounded-lg bg-white border border-brand-border p-3 flex justify-between items-center gap-2">
              <div>
                <div className="font-semibold text-ink">1. Protocol Block & Proof Rewards</div>
                <div className="text-ink-secondary text-[11px]">Paid as EIP-4895 withdrawals in the next block.</div>
              </div>
              <OriginBadge origin="live" label="Live v1" />
            </div>
            <div className="rounded-lg bg-white border border-brand-border p-3 flex justify-between items-center gap-2">
              <div>
                <div className="font-semibold text-ink">2. Finalization Reward (Stakers)</div>
                <div className="text-ink-secondary text-[11px]">Burned in full on Testnet (no staking yet).</div>
              </div>
              <OriginBadge origin="live" label="Burned on Testnet" />
            </div>
            <div className="rounded-lg bg-white border border-brand-border p-3 flex justify-between items-center gap-2">
              <div>
                <div className="font-semibold text-ink">3. Commercial Client Solution Fees</div>
                <div className="text-ink-secondary text-[11px]">Locked in on-chain marketplace for useful QUBO solutions.</div>
              </div>
              <OriginBadge origin="planned" label="Planned v2" />
            </div>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Recent Reward & Burn Summary</h2>
            <OriginBadge origin="computed" label="Sampled Blocks" />
          </div>
          {economicsSummary && economicsSummary.sampledRewardBlocks > 0 ? (
            <div className="space-y-4 text-xs">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rewardSamples} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EBD4E1" vertical={false} />
                    <XAxis
                      dataKey="height"
                      tickFormatter={(v: number) => `#${String(v).slice(-3)}`}
                      tick={{ fontSize: 10.5, fill: "#71717A" }}
                      axisLine={{ stroke: "#EBD4E1" }}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 10.5, fill: "#71717A" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      {...DARK_TOOLTIP_PROPS}
                      labelFormatter={(v) => `Block #${formatInteger(Number(v))}`}
                      formatter={(val: number, name: string) => [formatQms(val, 3), name]}
                    />
                    <Legend wrapperStyle={{ fontSize: "10.5px" }} />
                    <Bar dataKey="minerQms" stackId="r" fill="#DB2777" name="Miner" />
                    <Bar dataKey="proofQms" stackId="r" fill="#F472B6" name="Proof Bonus" />
                    <Bar dataKey="burntQms" stackId="r" fill="#18181B" radius={[3, 3, 0, 0]} name="Burnt" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-brand-border/60">
                <div>
                  <div className="text-[10.5px] text-ink-muted">Miner Total</div>
                  <div className="font-mono font-semibold text-ink">{formatQms(economicsSummary.minerTotal, 2)}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-ink-muted">Proof Total</div>
                  <div className="font-mono font-semibold text-ink">{formatQms(economicsSummary.proofTotal, 2)}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-ink-muted">Burnt Total</div>
                  <div className="font-mono font-semibold text-brand-deep">{formatQms(economicsSummary.burntTotal, 2)}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-ink-secondary leading-relaxed space-y-2">
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg bg-brand-light border border-brand-border p-3">
                  <div className="text-[11px] text-ink-secondary">Total Blocks Indexed</div>
                  <div className="font-mono font-semibold text-ink mt-0.5">
                    {data?.stats?.totalBlocks ? formatInteger(data.stats.totalBlocks) : "Data unavailable"}
                  </div>
                </div>
                <div className="rounded-lg bg-brand-light border border-brand-border p-3">
                  <div className="text-[11px] text-ink-secondary">Avg Difficulty (Sample)</div>
                  <div className="font-mono font-semibold text-ink mt-0.5">
                    {data?.sampleMeta.avgDifficulty ? `${formatNumber(data.sampleMeta.avgDifficulty, 1)} chunks` : "Data unavailable"}
                  </div>
                </div>
              </div>
            </div>
          )}
          <p className="text-[11px] text-ink-muted pt-2 border-t border-brand-border/60">
            Note: Reward parameters on QMS Testnet are chosen for testing only and do not represent final mainnet tokenomics.
          </p>
        </Card>
      </div>

      {/* Persistent Research Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <div className="flex items-center gap-2 mb-3">
            <FilePlus2 className="h-4 w-4 text-brand-deep" />
            <h2 className="text-sm font-semibold text-ink">
              {editingNoteId ? "Edit Research Note" : "New Research Note"}
            </h2>
          </div>
          <form onSubmit={handleNoteSubmit} className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-ink">Title</span>
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g. Casimir difficulty response observation"
                className="w-full h-9 px-3 rounded-lg border border-brand-border bg-white focus:border-brand focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-ink">Notes / Findings</span>
              <textarea
                required
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Document verified block heights, difficulty observations, or hypotheses…"
                className="w-full p-3 rounded-lg border border-brand-border bg-white focus:border-brand focus:outline-none resize-y"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-ink">Tags (comma-separated)</span>
              <input
                type="text"
                value={noteTags}
                onChange={(e) => setNoteTags(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-brand-border bg-white focus:border-brand focus:outline-none"
              />
            </label>
            <div className="flex gap-2">
              <Button type="submit" size="sm" className="flex-1">
                {editingNoteId ? "Update Note" : "Save Note"}
              </Button>
              {editingNoteId && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingNoteId(null);
                    setNoteTitle("");
                    setNoteContent("");
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Card>

        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Saved Research Notes ({store.notes.length})</h2>
          {store.notes.length === 0 ? (
            <EmptyState
              title="No research notes yet"
              description="Save observations, protocol hypotheses, or block-level findings here. Notes persist across refreshes via QubitForge's server store."
            />
          ) : (
            <div className="space-y-3">
              {store.notes.map((note) => (
                <Card key={note.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{note.title}</h3>
                      <div className="text-[11px] text-ink-muted">
                        Updated {new Date(note.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Edit note"
                        onClick={() => {
                          setEditingNoteId(note.id);
                          setNoteTitle(note.title);
                          setNoteContent(note.content);
                          setNoteTags(note.tags.join(", "));
                        }}
                        className="p-1.5 rounded-lg text-ink-secondary hover:text-brand-deep hover:bg-brand-light"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={() => deleteNote(note.id)}
                        className="p-1.5 rounded-lg text-ink-secondary hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-ink-secondary whitespace-pre-wrap leading-relaxed">
                    {note.content}
                  </p>
                  {note.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {note.tags.map((tag) => (
                        <span key={tag} className="qf-badge-pink text-[10.5px] py-0 px-2">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
