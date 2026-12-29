"use client";

import React, { useRef, useState } from "react";
import { Upload, FileCode2, ExternalLink, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button, Card, OriginBadge } from "@/components/ui/primitives";
import { QMS_TESTNET } from "@/lib/qms/constants";
import {
  parseMatrixMarketText,
  readMtxFile,
  SAMPLE_QUBO_MTX,
  type ParsedMtxResult,
} from "@/lib/qubo/mtxParser";
import { formatInteger } from "@/lib/qms/format";

export function QuboMatrixViewer() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedMtxResult | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    if (file.size > 40 * 1024 * 1024) {
      setError("File exceeds 40 MB browser limit.");
      return;
    }
    try {
      const text = await readMtxFile(file);
      const res = parseMatrixMarketText(text, 24);
      setParsed(res);
      setFileName(file.name);
      setIsSample(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse Matrix Market file.");
    }
  };

  const loadSample = () => {
    setError(null);
    const res = parseMatrixMarketText(SAMPLE_QUBO_MTX, 12);
    setParsed(res);
    setFileName("sample-qubo-12x12.mtx");
    setIsSample(true);
  };

  const cellMap = new Map<string, ParsedMtxResult["heatmap"][number]>();
  if (parsed) {
    for (const c of parsed.heatmap) {
      cellMap.set(`${c.r}:${c.c}`, c);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">QUBO Matrix Market Inspector (.mtx / .mtx.gz)</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Parsed 100% locally in your browser using native gzip decompression. Nothing is uploaded.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={loadSample}>
              <FileCode2 className="h-3.5 w-3.5" /> Load 12x12 Sample
            </Button>
            <a
              href={QMS_TESTNET.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-brand-border bg-white px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-brand-deep hover:border-brand/40"
            >
              Get .mtx.gz <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          className={`cursor-pointer rounded-xl border border-dashed p-8 text-center transition-colors ${
            dragging
              ? "border-brand-deep bg-brand-light"
              : "border-brand-border bg-surface-canvas hover:bg-brand-light/50 hover:border-brand/60"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".mtx,.gz,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          <Upload className="h-6 w-6 text-brand-deep mx-auto mb-2" />
          <div className="text-sm font-medium text-ink">
            Drop a QMS <code className="font-mono text-xs text-brand-deep">.mtx.gz</code> or <code className="font-mono text-xs text-brand-deep">.mtx</code> file here
          </div>
          <p className="text-xs text-ink-secondary mt-1">
            Click to browse. Download real block instances from any block page on QMSscan under View details.
          </p>
        </div>

        {error && (
          <div className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
      </Card>

      {parsed && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-ink">{fileName}</span>
              <OriginBadge
                origin={isSample ? "simulation" : "confirmed"}
                label={isSample ? "LOCAL SAMPLE" : "LOCAL FILE PARSED"}
              />
              <span className="text-ink-muted font-mono">
                {parsed.format} / {parsed.field} / {parsed.symmetry}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setParsed(null);
                setFileName(null);
              }}
              className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink"
            >
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Dimensions</div>
              <div className="font-mono text-xl font-semibold text-ink mt-1">
                {formatInteger(parsed.rows)} × {formatInteger(parsed.cols)}
              </div>
              <div className="text-[11px] text-ink-secondary mt-0.5">{formatInteger(parsed.parsedEntries)} stored entries</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Density / Sparsity</div>
              <div className="font-mono text-xl font-semibold text-brand-deep mt-1">{parsed.densityPct}%</div>
              <div className="text-[11px] text-ink-secondary mt-0.5">{parsed.sparsityPct}% zero entries</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Linear vs Coupling</div>
              <div className="font-mono text-xl font-semibold text-ink mt-1">
                {formatInteger(parsed.diagonalCount)} / {formatInteger(parsed.offDiagonalCount)}
              </div>
              <div className="text-[11px] text-ink-secondary mt-0.5">Diagonal / off-diagonal</div>
            </Card>
            <Card className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-ink-muted font-semibold">Weight Range</div>
              <div className="font-mono text-lg font-semibold text-ink mt-1">
                [{parsed.minWeight}, {parsed.maxWeight}]
              </div>
              <div className="text-[11px] text-ink-secondary mt-0.5">Mean: {parsed.meanWeight}</div>
            </Card>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Sparsity Heatmap */}
            <Card className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">Sparsity &amp; Coupling Heatmap</h3>
                <p className="text-xs text-ink-secondary">
                  Binned {parsed.gridSize}×{parsed.gridSize} matrix view. Magenta = positive sum, Charcoal = negative sum.
                </p>
              </div>
              <svg
                viewBox={`0 0 ${parsed.gridSize} ${parsed.gridSize}`}
                className="w-full max-w-[360px] mx-auto aspect-square rounded-lg border border-brand-border bg-surface-canvas"
              >
                {parsed.heatmap.map((cell) => {
                  const intensity = Math.min(1, 0.2 + (cell.count / Math.max(1, parsed.maxCellCount)) * 0.8);
                  const fill =
                    cell.signedSum >= 0
                      ? `rgba(219, 39, 119, ${intensity.toFixed(2)})`
                      : `rgba(24, 24, 27, ${intensity.toFixed(2)})`;
                  return (
                    <rect
                      key={`${cell.r}-${cell.c}`}
                      x={cell.c + 0.05}
                      y={cell.r + 0.05}
                      width={0.9}
                      height={0.9}
                      rx={0.12}
                      fill={fill}
                    >
                      <title>{`Cell (${cell.r + 1}, ${cell.c + 1}) · count=${cell.count} · signedSum=${cell.signedSum}`}</title>
                    </rect>
                  );
                })}
              </svg>
            </Card>

            {/* Weight Histogram */}
            <Card className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">Weight Distribution</h3>
                <p className="text-xs text-ink-secondary">
                  Histogram of coefficient values Q[i, j] across parsed entries.
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={parsed.histogram} margin={{ top: 8, right: 8, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EBD4E1" vertical={false} />
                    <XAxis dataKey="range" tick={{ fontSize: 10, fill: "#71717A" }} axisLine={{ stroke: "#EBD4E1" }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#71717A" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#18181B",
                        borderColor: "#27272A",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#FFFFFF",
                      }}
                      itemStyle={{ color: "#FCE7F3" }}
                      labelStyle={{ color: "#A1A1AA" }}
                    />
                    <Bar dataKey="count" fill="#DB2777" radius={[4, 4, 0, 0]} name="Entries" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Strongest Linear & Quadratic Terms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-brand-border text-xs font-semibold text-ink">
                Top Linear Biases (Diagonal Q[i, i])
              </div>
              <table className="w-full text-xs">
                <thead className="bg-surface-tint text-ink-muted border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">Index (i, i)</th>
                    <th className="px-4 py-2 text-right font-medium">Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60 font-mono">
                  {parsed.topDiagonal.map((e) => (
                    <tr key={`${e.row}-${e.col}`}>
                      <td className="px-4 py-2 text-ink">({e.row}, {e.col})</td>
                      <td className={`px-4 py-2 text-right font-semibold ${e.value >= 0 ? "text-brand-deep" : "text-ink"}`}>
                        {e.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card className="p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-brand-border text-xs font-semibold text-ink">
                Top Quadratic Couplings (Off-Diagonal Q[i, j])
              </div>
              <table className="w-full text-xs">
                <thead className="bg-surface-tint text-ink-muted border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">Pair (i, j)</th>
                    <th className="px-4 py-2 text-right font-medium">Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60 font-mono">
                  {parsed.topCouplings.map((e) => (
                    <tr key={`${e.row}-${e.col}`}>
                      <td className="px-4 py-2 text-ink">({e.row}, {e.col})</td>
                      <td className={`px-4 py-2 text-right font-semibold ${e.value >= 0 ? "text-brand-deep" : "text-ink"}`}>
                        {e.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
