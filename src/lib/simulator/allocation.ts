/**
 * Deterministic Resource Allocation (0/1 Knapsack) solved exactly with DP
 * and compared against a value-to-cost Greedy baseline.
 * Clearly labeled LOCAL SIMULATION.
 */

import { clampNumber, createSeededRng } from "./prng";

export interface AllocationParams {
  itemCount: number;
  budgetCapacity: number;
  seed: number;
}

export interface AllocationItem {
  id: string;
  name: string;
  cost: number;
  utility: number;
  ratio: number;
  selectedOptimal: boolean;
  selectedGreedy: boolean;
}

export interface AllocationResult {
  origin: "local_simulation";
  problemType: "allocation";
  params: AllocationParams;
  items: AllocationItem[];
  optimalUtility: number;
  optimalCost: number;
  greedyUtility: number;
  greedyCost: number;
  utilizationPct: number;
  gainOverGreedyPct: number;
  durationMs: number;
}

const WORKLOAD_NAMES = [
  "Portfolio Batch",
  "Protein Fold Task",
  "Risk Sim Cluster",
  "Grid Balancing",
  "Logistics Matrix",
  "Molecular Dock",
  "Credit Scoring",
  "Fraud Graph",
  "Demand Forecast",
  "Route Dispatch",
  "Option Pricing",
  "Energy Hedging",
  "Sensor Fusion",
  "Yield Optimize",
];

export function runAllocationSimulation(raw: Partial<AllocationParams>): AllocationResult {
  const start = performance.now();
  const params: AllocationParams = {
    itemCount: Math.round(clampNumber(raw.itemCount ?? 10, 4, 14, 10)),
    budgetCapacity: Math.round(clampNumber(raw.budgetCapacity ?? 35, 10, 100, 35)),
    seed: Math.round(clampNumber(raw.seed ?? 77, 1, 999999, 77)),
  };

  const rng = createSeededRng(params.seed);
  const rawItems = Array.from({ length: params.itemCount }, (_, i) => {
    const cost = Math.round(4 + rng() * 14);
    const utility = Math.round(12 + cost * (1.8 + rng() * 2.2));
    return {
      id: `W${i + 1}`,
      name: WORKLOAD_NAMES[i] ?? `Workload ${i + 1}`,
      cost,
      utility,
      ratio: Number((utility / cost).toFixed(2)),
    };
  });

  // Exact 0/1 Knapsack DP
  const n = rawItems.length;
  const cap = params.budgetCapacity;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(cap + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    const { cost, utility } = rawItems[i - 1];
    for (let w = 0; w <= cap; w++) {
      dp[i][w] = dp[i - 1][w];
      if (cost <= w) {
        dp[i][w] = Math.max(dp[i][w], dp[i - 1][w - cost] + utility);
      }
    }
  }

  const optimalSet = new Set<number>();
  let wCursor = cap;
  for (let i = n; i >= 1; i--) {
    if (dp[i][wCursor] !== dp[i - 1][wCursor]) {
      optimalSet.add(i - 1);
      wCursor -= rawItems[i - 1].cost;
    }
  }

  // Greedy value/cost ratio baseline
  const order = rawItems.map((_, idx) => idx).sort((a, b) => rawItems[b].ratio - rawItems[a].ratio);
  const greedySet = new Set<number>();
  let greedyCost = 0;
  let greedyUtility = 0;
  for (const idx of order) {
    if (greedyCost + rawItems[idx].cost <= cap) {
      greedySet.add(idx);
      greedyCost += rawItems[idx].cost;
      greedyUtility += rawItems[idx].utility;
    }
  }

  const items: AllocationItem[] = rawItems.map((item, idx) => ({
    ...item,
    selectedOptimal: optimalSet.has(idx),
    selectedGreedy: greedySet.has(idx),
  }));

  const optimalUtility = dp[n][cap];
  const optimalCost = items.filter((i) => i.selectedOptimal).reduce((s, i) => s + i.cost, 0);
  const gainOverGreedyPct =
    greedyUtility > 0 ? ((optimalUtility - greedyUtility) / greedyUtility) * 100 : 0;

  return {
    origin: "local_simulation",
    problemType: "allocation",
    params,
    items,
    optimalUtility,
    optimalCost,
    greedyUtility,
    greedyCost,
    utilizationPct: Number(((optimalCost / cap) * 100).toFixed(1)),
    gainOverGreedyPct: Number(gainOverGreedyPct.toFixed(2)),
    durationMs: Number((performance.now() - start).toFixed(2)),
  };
}
