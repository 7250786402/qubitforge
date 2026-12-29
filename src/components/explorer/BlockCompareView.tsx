"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, RefreshCw } from "lucide-react";
import {
  Button,
  Card,
  ErrorState,
  OriginBadge,
  SectionHeader,
  Skeleton,
} from "@/components/ui/primitives";
import {
  formatInteger,
  formatQms,
  formatTimestamp,
  shortenAddress,
  weiToQms,
} from "@/lib/qms/format";
import type { QmsBlockDetailPayload } from "@/lib/qms/types";

function numericDelta(a: number | null, b: number | null, suffix = ""): string {
  if (a === null || b === null) return "n/a";
  const diff = b - a;
  if (diff === 0) return `0${suffix}`;
  return `${diff > 0 ? "+" : ""}${formatInteger(diff)}${suffix}`;
}

export function BlockCompareView() {
  const searchParams = useSearchParams();
  const initialA = searchParams.get("a") ?? "";
  const initialB = searchParams.get("b") ?? "";

  const [inputA, setInputA] = useState(initialA);
  const [inputB, setInputB] = useState(initialB);
  const [blockA, setBlockA] = useState<QmsBlockDetailPayload | null>(null);
  const [blockB, setBlockB] = useState<QmsBlockDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPair = useCallback(async (idA: string, idB: string) => {
    const cleanA = idA.trim();
    const cleanB = idB.trim();
    if (!cleanA || !cleanB) {
      setError("Enter two block heights or hashes to compare.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [resA, resB] = await Promise.all([
        fetch(`/api/qms/blocks/${encodeURIComponent(cleanA)}`, { cache: "no-store" }),
        fetch(`/api/qms/blocks/${encodeURIComponent(cleanB)}`, { cache: "no-store" }),
      ]);
      if (!resA.ok) throw new Error(`Block A (${cleanA}) lookup failed (HTTP ${resA.status})`);
      if (!resB.ok) throw new Error(`Block B (${cleanB}) lookup failed (HTTP ${resB.status})`);
      const [jsonA, jsonB] = (await Promise.all([resA.json(), resB.json()])) as [
        QmsBlockDetailPayload,
        QmsBlockDetailPayload,
      ];
      setBlockA(jsonA);
      setBlockB(jsonB);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compare blocks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialA && initialB) {
      void loadPair(initialA, initialB);
    } else {
      // Auto-load latest two finalized blocks for immediate usefulness
      void (async () => {
        setLoading(true);
        try {
          const res = await fetch("/api/qms/blocks?pages=1", { cache: "no-store" });
          if (!res.ok) throw new Error("Could not fetch recent blocks");
          const json = (await res.json()) as { blocks?: Array<{ height: number; finality: string }> };
          const finalized = (json.blocks ?? []).filter((b) => b.finality === "finalized");
          if (finalized.length >= 2) {
            const b = String(finalized[0].height);
            const a = String(finalized[1].height);
            setInputA(a);
            setInputB(b);
            await loadPair(a, b);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : "Failed to initialize comparison");
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [initialA, initialB, loadPair]);

  const a = blockA?.block ?? null;
  const b = blockB?.block ?? null;

  const rows: Array<{ label: string; valA: string; valB: string; delta: string }> =
    a && b
      ? [
          {
            label: "Height",
            valA: `#${formatInteger(a.height)}`,
            valB: `#${formatInteger(b.height)}`,
            delta: numericDelta(a.height, b.height, " blocks"),
          },
          {
            label: "Finality",
            valA: a.finality,
            valB: b.finality,
            delta: a.finality === b.finality ? "same" : "changed",
          },
          {
            label: "Miner",
            valA: shortenAddress(a.miner, 6),
            valB: shortenAddress(b.miner, 6),
            delta: a.miner === b.miner ? "same miner" : "different",
          },
          {
            label: "PoUW Difficulty",
            valA: a.difficultyIndexed ? formatInteger(a.difficulty) : "Pending",
            valB: b.difficultyIndexed ? formatInteger(b.difficulty) : "Pending",
            delta:
              a.difficultyIndexed && b.difficultyIndexed
                ? numericDelta(a.difficulty, b.difficulty, " chunks")
                : "n/a",
          },
          {
            label: "Transactions",
            valA: formatInteger(a.txCount),
            valB: formatInteger(b.txCount),
            delta: numericDelta(a.txCount, b.txCount),
          },
          {
            label: "Gas Used %",
            valA: `${a.gasUsedPct.toFixed(2)}%`,
            valB: `${b.gasUsedPct.toFixed(2)}%`,
            delta: `${b.gasUsedPct - a.gasUsedPct >= 0 ? "+" : ""}${(b.gasUsedPct - a.gasUsedPct).toFixed(2)}%`,
          },
          {
            label: "Block Size",
            valA: `${formatInteger(a.sizeBytes)} B`,
            valB: `${formatInteger(b.sizeBytes)} B`,
            delta: numericDelta(a.sizeBytes, b.sizeBytes, " B"),
          },
          {
            label: "Miner New Block Reward",
            valA: a.rewardBreakdown ? formatQms(a.rewardBreakdown.minerQms, 4) : "n/a",
            valB: b.rewardBreakdown ? formatQms(b.rewardBreakdown.minerQms, 4) : "n/a",
            delta:
              a.rewardBreakdown && b.rewardBreakdown
                ? `${b.rewardBreakdown.minerQms - a.rewardBreakdown.minerQms >= 0 ? "+" : ""}${(b.rewardBreakdown.minerQms - a.rewardBreakdown.minerQms).toFixed(4)} QMS`
                : "n/a",
          },
          {
            label: "Proof Bonus",
            valA: a.rewardBreakdown ? formatQms(a.rewardBreakdown.finalizationProofQms, 4) : "n/a",
            valB: b.rewardBreakdown ? formatQms(b.rewardBreakdown.finalizationProofQms, 4) : "n/a",
            delta:
              a.rewardBreakdown && b.rewardBreakdown
                ? `${b.rewardBreakdown.finalizationProofQms - a.rewardBreakdown.finalizationProofQms >= 0 ? "+" : ""}${(b.rewardBreakdown.finalizationProofQms - a.rewardBreakdown.finalizationProofQms).toFixed(4)} QMS`
                : "n/a",
          },
          {
            label: "Burnt Reward",
            valA: a.rewardBreakdown ? formatQms(a.rewardBreakdown.burntQms, 4) : "n/a",
            valB: b.rewardBreakdown ? formatQms(b.rewardBreakdown.burntQms, 4) : "n/a",
            delta:
              a.rewardBreakdown && b.rewardBreakdown
                ? `${b.rewardBreakdown.burntQms - a.rewardBreakdown.burntQms >= 0 ? "+" : ""}${(b.rewardBreakdown.burntQms - a.rewardBreakdown.burntQms).toFixed(4)} QMS`
                : "n/a",
          },
          {
            label: "Priority Fees / Tip",
            valA: formatQms(weiToQms(a.priorityFeeWei, 8), 8),
            valB: formatQms(weiToQms(b.priorityFeeWei, 8), 8),
            delta: `${weiToQms(b.priorityFeeWei, 8) - weiToQms(a.priorityFeeWei, 8) >= 0 ? "+" : ""}${(weiToQms(b.priorityFeeWei, 8) - weiToQms(a.priorityFeeWei, 8)).toFixed(6)} QMS`,
          },
          {
            label: "Timestamp (UTC)",
            valA: formatTimestamp(a.timestamp),
            valB: formatTimestamp(b.timestamp),
            delta:
              Math.round((Date.parse(b.timestamp) - Date.parse(a.timestamp)) / 1000) + "s",
          },
        ]
      : [];

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/explorer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-brand-deep mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to PoUW Explorer
        </Link>
        <SectionHeader
          title="Compare Blocks"
          description="Side-by-side comparison of Casimir PoUW parameters, gas usage, and EIP-4895 reward breakdowns."
          badge={<OriginBadge origin="live" label="QMSscan v2" />}
        />
      </div>

      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadPair(inputA, inputB);
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 text-xs"
        >
          <label className="flex-1 space-y-1">
            <span className="font-medium text-ink">Block A (height or hash)</span>
            <input
              type="text"
              value={inputA}
              onChange={(e) => setInputA(e.target.value)}
              placeholder="e.g. 252754"
              className="w-full h-9 px-3 rounded-lg border border-brand-border bg-white font-mono focus:border-brand focus:outline-none"
            />
          </label>
          <div className="hidden sm:flex items-center justify-center h-9 px-1 text-ink-muted">
            <ArrowLeftRight className="h-4 w-4" />
          </div>
          <label className="flex-1 space-y-1">
            <span className="font-medium text-ink">Block B (height or hash)</span>
            <input
              type="text"
              value={inputB}
              onChange={(e) => setInputB(e.target.value)}
              placeholder="e.g. 252755"
              className="w-full h-9 px-3 rounded-lg border border-brand-border bg-white font-mono focus:border-brand focus:outline-none"
            />
          </label>
          <Button type="submit" size="sm" disabled={loading} className="h-9">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Compare
          </Button>
        </form>
      </Card>

      {error && <ErrorState message={error} onRetry={() => void loadPair(inputA, inputB)} />}

      {loading && !a ? (
        <Skeleton className="h-72" />
      ) : a && b ? (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface-tint text-[11px] uppercase tracking-wider text-ink-muted border-b border-brand-border">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Metric</th>
                  <th className="px-4 py-3 text-right font-medium">
                    <Link href={`/explorer/${a.height}`} className="text-brand-deep hover:underline font-mono">
                      Block #{formatInteger(a.height)}
                    </Link>
                  </th>
                  <th className="px-4 py-3 text-right font-medium">
                    <Link href={`/explorer/${b.height}`} className="text-brand-deep hover:underline font-mono">
                      Block #{formatInteger(b.height)}
                    </Link>
                  </th>
                  <th className="px-4 py-3 text-right font-medium">Delta (B − A)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60">
                {rows.map((row) => (
                  <tr key={row.label} className="hover:bg-brand-light/40">
                    <td className="px-4 py-2.5 font-medium text-ink">{row.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-ink-secondary tabular-nums">{row.valA}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-ink tabular-nums">{row.valB}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-brand-deep tabular-nums">{row.delta}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
