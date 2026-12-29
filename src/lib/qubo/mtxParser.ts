/**
 * Client-side Matrix Market (.mtx / .mtx.gz) parser for QUBO instances.
 * Zero server uploads — files are parsed locally inside the user's browser.
 */

export interface MtxEntry {
  row: number; // 1-based Matrix Market index
  col: number; // 1-based Matrix Market index
  value: number;
}

export interface MtxHeatmapCell {
  r: number;
  c: number;
  count: number;
  avgAbsWeight: number;
  signedSum: number;
}

export interface MtxHistogramBin {
  range: string;
  count: number;
}

export interface ParsedMtxResult {
  format: string;
  field: string;
  symmetry: string;
  rows: number;
  cols: number;
  declaredEntries: number;
  parsedEntries: number;
  diagonalCount: number;
  offDiagonalCount: number;
  densityPct: number;
  sparsityPct: number;
  minWeight: number;
  maxWeight: number;
  meanWeight: number;
  minAbsWeight: number;
  maxAbsWeight: number;
  gridSize: number;
  heatmap: MtxHeatmapCell[];
  maxCellCount: number;
  histogram: MtxHistogramBin[];
  topDiagonal: MtxEntry[];
  topCouplings: MtxEntry[];
  truncatedForDisplay: boolean;
}

export const SAMPLE_QUBO_MTX = `%%MatrixMarket matrix coordinate real symmetric
% QubitForge educational sample QUBO (12x12 sparse Ising-style coupling matrix)
% Download real block instances from https://testnet.qmsscan.io (.mtx.gz)
12 12 31
1 1 -1.85
2 2 0.72
3 3 -2.40
4 4 1.15
5 5 -0.94
6 6 2.10
7 7 -1.62
8 8 0.45
9 9 -2.05
10 10 1.38
11 11 -0.80
12 12 1.92
1 2 1.45
1 4 -0.92
1 7 0.63
2 3 -1.28
2 5 0.88
3 6 1.74
3 9 -1.10
4 5 0.56
4 8 -1.55
5 10 1.22
6 7 -0.77
6 11 1.65
7 8 0.49
8 12 -1.90
9 10 0.95
9 11 -0.68
10 12 1.31
11 12 -1.12
2 9 0.84
`;

export function parseMatrixMarketText(text: string, gridSize = 24): ParsedMtxResult {
  const lines = text.split(/\r?\n/);
  let format = "coordinate";
  let field = "real";
  let symmetry = "general";

  let headerSeen = false;
  let rows = 0;
  let cols = 0;
  let declaredEntries = 0;
  const entries: MtxEntry[] = [];
  const MAX_STORED_ENTRIES = 120_000;
  let truncatedForDisplay = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    if (raw.startsWith("%%MatrixMarket")) {
      const parts = raw.split(/\s+/);
      if (parts.length >= 5) {
        format = parts[2].toLowerCase();
        field = parts[3].toLowerCase();
        symmetry = parts[4].toLowerCase();
      }
      continue;
    }

    if (raw.startsWith("%")) continue;

    if (!headerSeen) {
      const dims = raw.split(/\s+/).map(Number);
      if (dims.length < 3 || !dims.every((n) => Number.isFinite(n) && n >= 0)) {
        throw new Error("Invalid Matrix Market size line. Expected: rows cols nonzeros");
      }
      rows = Math.floor(dims[0]);
      cols = Math.floor(dims[1]);
      declaredEntries = Math.floor(dims[2]);
      if (rows === 0 || cols === 0) {
        throw new Error("Matrix dimensions must be greater than zero.");
      }
      headerSeen = true;
      continue;
    }

    if (entries.length >= MAX_STORED_ENTRIES) {
      truncatedForDisplay = true;
      break;
    }

    const parts = raw.split(/\s+/);
    const r = Number.parseInt(parts[0], 10);
    const c = Number.parseInt(parts[1], 10);
    const v = field === "pattern" ? 1 : Number.parseFloat(parts[2] ?? "NaN");
    if (!Number.isFinite(r) || !Number.isFinite(c) || !Number.isFinite(v)) continue;
    entries.push({ row: r, col: c, value: v });
  }

  if (!headerSeen) {
    throw new Error("No valid Matrix Market header found in file.");
  }

  const effGrid = Math.max(4, Math.min(gridSize, Math.max(rows, cols)));
  const cellMap = new Map<string, { r: number; c: number; count: number; absSum: number; signedSum: number }>();

  let minWeight = entries.length ? entries[0].value : 0;
  let maxWeight = entries.length ? entries[0].value : 0;
  let minAbsWeight = entries.length ? Math.abs(entries[0].value) : 0;
  let maxAbsWeight = entries.length ? Math.abs(entries[0].value) : 0;
  let weightSum = 0;
  let diagonalCount = 0;
  let offDiagonalCount = 0;

  const isSym = symmetry === "symmetric" || symmetry === "skew-symmetric" || symmetry === "hermitian";

  const addToCell = (row1: number, col1: number, val: number) => {
    const gr = Math.min(effGrid - 1, Math.floor(((row1 - 1) / rows) * effGrid));
    const gc = Math.min(effGrid - 1, Math.floor(((col1 - 1) / cols) * effGrid));
    const key = `${gr}:${gc}`;
    const existing = cellMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.absSum += Math.abs(val);
      existing.signedSum += val;
    } else {
      cellMap.set(key, { r: gr, c: gc, count: 1, absSum: Math.abs(val), signedSum: val });
    }
  };

  for (const e of entries) {
    if (e.value < minWeight) minWeight = e.value;
    if (e.value > maxWeight) maxWeight = e.value;
    const av = Math.abs(e.value);
    if (av < minAbsWeight) minAbsWeight = av;
    if (av > maxAbsWeight) maxAbsWeight = av;
    weightSum += e.value;

    addToCell(e.row, e.col, e.value);
    if (e.row === e.col) {
      diagonalCount += 1;
    } else {
      offDiagonalCount += 1;
      if (isSym) {
        addToCell(e.col, e.row, symmetry === "skew-symmetric" ? -e.value : e.value);
      }
    }
  }

  const heatmap: MtxHeatmapCell[] = [];
  let maxCellCount = 0;
  for (const cell of cellMap.values()) {
    if (cell.count > maxCellCount) maxCellCount = cell.count;
    heatmap.push({
      r: cell.r,
      c: cell.c,
      count: cell.count,
      avgAbsWeight: Number((cell.absSum / cell.count).toFixed(4)),
      signedSum: Number(cell.signedSum.toFixed(4)),
    });
  }

  // Weight distribution histogram (8 bins)
  const binCount = 8;
  const span = maxWeight - minWeight || 1;
  const counts = Array<number>(binCount).fill(0);
  for (const e of entries) {
    const idx = Math.min(binCount - 1, Math.floor(((e.value - minWeight) / span) * binCount));
    counts[idx] += 1;
  }
  const histogram: MtxHistogramBin[] = counts.map((count, i) => {
    const lo = minWeight + (i / binCount) * span;
    const hi = minWeight + ((i + 1) / binCount) * span;
    return {
      range: `${lo.toFixed(1)}..${hi.toFixed(1)}`,
      count,
    };
  });

  const effectiveNonZeros = isSym ? diagonalCount + offDiagonalCount * 2 : entries.length;
  const totalSlots = rows * cols;
  const densityPct = totalSlots > 0 ? Math.min(100, (effectiveNonZeros / totalSlots) * 100) : 0;

  const topDiagonal = entries
    .filter((e) => e.row === e.col)
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 8);

  const topCouplings = entries
    .filter((e) => e.row !== e.col)
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 8);

  return {
    format,
    field,
    symmetry,
    rows,
    cols,
    declaredEntries,
    parsedEntries: entries.length,
    diagonalCount,
    offDiagonalCount,
    densityPct: Number(densityPct.toFixed(2)),
    sparsityPct: Number((100 - densityPct).toFixed(2)),
    minWeight: Number(minWeight.toFixed(4)),
    maxWeight: Number(maxWeight.toFixed(4)),
    meanWeight: entries.length ? Number((weightSum / entries.length).toFixed(4)) : 0,
    minAbsWeight: Number(minAbsWeight.toFixed(4)),
    maxAbsWeight: Number(maxAbsWeight.toFixed(4)),
    gridSize: effGrid,
    heatmap,
    maxCellCount,
    histogram,
    topDiagonal,
    topCouplings,
    truncatedForDisplay,
  };
}

export async function readMtxFile(file: File): Promise<string> {
  if (file.name.toLowerCase().endsWith(".gz")) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Your browser does not support native gzip decompression. Upload an extracted .mtx file.");
    }
    const ds = new DecompressionStream("gzip");
    const stream = file.stream().pipeThrough(ds);
    return await new Response(stream).text();
  }
  return await file.text();
}
