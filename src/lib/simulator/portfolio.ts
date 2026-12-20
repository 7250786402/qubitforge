/**
 * Deterministic Portfolio Optimization formulated as QUBO:
 *   minimize  λ * xᵀΣx  −  μᵀx  +  P * (∑xᵢ − B)²
 * where x ∈ {0, 1}ⁿ indicates asset selection.
 *
 * Clearly labeled LOCAL SIMULATION (educational; not submitted to QMS network).
 */

import { clampNumber, createSeededRng } from "./prng";

export interface PortfolioParams {
  assetCount: number;
  budgetCount: number;
  riskAversion: number;
  penaltyWeight: number;
  iterations: number;
  seed: number;
}

export interface PortfolioAsset {
  id: string;
  label: string;
  expectedReturnPct: number;
  volatilityPct: number;
  selected: boolean;
}

export interface ConvergencePoint {
  step: number;
  energy: number;
  bestEnergy: number;
}

export interface PortfolioResult {
  origin: "local_simulation";
  problemType: "portfolio";
  params: PortfolioParams;
  assets: PortfolioAsset[];
  bitstring: number[];
  selectedCount: number;
  budgetSatisfied: boolean;
  objectiveValue: number;
  expectedReturnPct: number;
  portfolioRiskPct: number;
  sharpeProxy: number;
  quboDiagonal: number[];
  convergence: ConvergencePoint[];
  durationMs: number;
  evaluations: number;
}

const ASSET_LABELS = [
  "Alpha Bond",
  "Quantum ETF",
  "Grid Infra",
  "BioTech Core",
  "Clean Energy",
  "Semi Cap",
  "Cloud REIT",
  "Treasury Note",
  "Robotics",
  "Health Index",
  "Compute Pool",
  "FinTech Mid",
];

function computeQuboEnergy(
  x: number[],
  Q: number[][]
): number {
  let e = 0;
  const n = x.length;
  for (let i = 0; i < n; i++) {
    if (x[i] === 0) continue;
    for (let j = i; j < n; j++) {
      if (x[j] === 0) continue;
      e += Q[i][j];
    }
  }
  return e;
}

export function runPortfolioSimulation(raw: Partial<PortfolioParams>): PortfolioResult {
  const start = performance.now();
  const params: PortfolioParams = {
    assetCount: Math.round(clampNumber(raw.assetCount ?? 8, 4, 12, 8)),
    budgetCount: Math.round(clampNumber(raw.budgetCount ?? 4, 1, 12, 4)),
    riskAversion: Number(clampNumber(raw.riskAversion ?? 0.65, 0.1, 2.5, 0.65).toFixed(2)),
    penaltyWeight: Number(clampNumber(raw.penaltyWeight ?? 1.2, 0.2, 5.0, 1.2).toFixed(2)),
    iterations: Math.round(clampNumber(raw.iterations ?? 400, 80, 2000, 400)),
    seed: Math.round(clampNumber(raw.seed ?? 42, 1, 999999, 42)),
  };
  if (params.budgetCount > params.assetCount) {
    params.budgetCount = Math.max(1, Math.floor(params.assetCount / 2));
  }

  const rng = createSeededRng(params.seed);
  const n = params.assetCount;

  // Deterministic synthetic returns (mu) and covariance matrix (Sigma)
  const mu: number[] = [];
  const vol: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = 0.04 + rng() * 0.16; // 4% to 20%
    const v = 0.08 + r * 0.9 + rng() * 0.12;
    mu.push(Number(r.toFixed(4)));
    vol.push(Number(v.toFixed(4)));
  }

  const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      if (i === j) {
        sigma[i][j] = vol[i] * vol[i];
      } else {
        const corr = 0.1 + rng() * 0.55;
        const cov = corr * vol[i] * vol[j];
        sigma[i][j] = cov;
        sigma[j][i] = cov;
      }
    }
  }

  // Build upper-triangular QUBO matrix Q for min λ xᵀΣx − μᵀx + P (∑x − B)²
  const lambda = params.riskAversion * 4;
  const P = params.penaltyWeight;
  const B = params.budgetCount;

  const Q: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    Q[i][i] = lambda * sigma[i][i] - mu[i] + P * (1 - 2 * B);
    for (let j = i + 1; j < n; j++) {
      Q[i][j] = 2 * lambda * sigma[i][j] + 2 * P;
    }
  }

  // Simulated Annealing solver
  const current: number[] = Array.from({ length: n }, () => (rng() > 0.5 ? 1 : 0));
  let currentEnergy = computeQuboEnergy(current, Q);
  let best: number[] = [...current];
  let bestEnergy = currentEnergy;

  const convergence: ConvergencePoint[] = [];
  const sampleEvery = Math.max(1, Math.floor(params.iterations / 24));
  const tStart = 2.5;
  const tEnd = 0.01;

  for (let step = 0; step < params.iterations; step++) {
    const progress = step / Math.max(1, params.iterations - 1);
    const temp = tStart * Math.pow(tEnd / tStart, progress);
    const flipIdx = Math.floor(rng() * n);
    current[flipIdx] = 1 - current[flipIdx];
    const candidateEnergy = computeQuboEnergy(current, Q);
    const delta = candidateEnergy - currentEnergy;

    if (delta <= 0 || rng() < Math.exp(-delta / Math.max(temp, 1e-6))) {
      currentEnergy = candidateEnergy;
      if (currentEnergy < bestEnergy) {
        bestEnergy = currentEnergy;
        best = [...current];
      }
    } else {
      current[flipIdx] = 1 - current[flipIdx];
    }

    if (step === 0 || step === params.iterations - 1 || step % sampleEvery === 0) {
      convergence.push({
        step: step + 1,
        energy: Number((currentEnergy + P * B * B).toFixed(4)),
        bestEnergy: Number((bestEnergy + P * B * B).toFixed(4)),
      });
    }
  }

  const selectedCount = best.reduce((s, v) => s + v, 0);
  const weightDenom = Math.max(1, selectedCount);
  const expectedReturn =
    best.reduce((s, v, i) => s + v * mu[i], 0) / weightDenom;

  let variance = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      variance += (best[i] / weightDenom) * (best[j] / weightDenom) * sigma[i][j];
    }
  }
  const risk = Math.sqrt(Math.max(0, variance));

  const assets: PortfolioAsset[] = best.map((sel, i) => ({
    id: `A${i + 1}`,
    label: ASSET_LABELS[i] ?? `Asset ${i + 1}`,
    expectedReturnPct: Number((mu[i] * 100).toFixed(2)),
    volatilityPct: Number((vol[i] * 100).toFixed(2)),
    selected: sel === 1,
  }));

  return {
    origin: "local_simulation",
    problemType: "portfolio",
    params,
    assets,
    bitstring: best,
    selectedCount,
    budgetSatisfied: selectedCount === params.budgetCount,
    objectiveValue: Number((bestEnergy + P * B * B).toFixed(4)),
    expectedReturnPct: Number((expectedReturn * 100).toFixed(2)),
    portfolioRiskPct: Number((risk * 100).toFixed(2)),
    sharpeProxy: risk > 0 ? Number(((expectedReturn - 0.03) / risk).toFixed(2)) : 0,
    quboDiagonal: Q.map((row, i) => Number(row[i].toFixed(4))),
    convergence,
    durationMs: Number((performance.now() - start).toFixed(2)),
    evaluations: params.iterations + 1,
  };
}
