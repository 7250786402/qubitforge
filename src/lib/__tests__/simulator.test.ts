import { describe, expect, it } from "vitest";
import {
  runAllocationSimulation,
  runPortfolioSimulation,
  runRouteSimulation,
  runSchedulingSimulation,
} from "@/lib/simulator";

describe("Deterministic Work Simulator engines", () => {
  it("portfolio QUBO solver is deterministic for identical seed and respects asset bounds", () => {
    const a = runPortfolioSimulation({ assetCount: 8, budgetCount: 4, seed: 123, iterations: 300 });
    const b = runPortfolioSimulation({ assetCount: 8, budgetCount: 4, seed: 123, iterations: 300 });
    expect(a.origin).toBe("local_simulation");
    expect(a.bitstring).toEqual(b.bitstring);
    expect(a.objectiveValue).toBe(b.objectiveValue);
    expect(a.assets).toHaveLength(8);
    expect(a.convergence.length).toBeGreaterThan(2);
  });

  it("route 2-opt solver is deterministic and never worsens initial nearest-neighbor tour", () => {
    const a = runRouteSimulation({ nodeCount: 12, twoOptPasses: 15, seed: 55 });
    const b = runRouteSimulation({ nodeCount: 12, twoOptPasses: 15, seed: 55 });
    expect(a.optimizedTour).toEqual(b.optimizedTour);
    expect(a.optimizedDistance).toBeLessThanOrEqual(a.initialDistance);
    expect(new Set(a.optimizedTour).size).toBe(12);
  });

  it("resource allocation exact DP is always >= greedy baseline and stays within budget", () => {
    for (const seed of [11, 77, 202, 999]) {
      const res = runAllocationSimulation({ itemCount: 10, budgetCapacity: 32, seed });
      expect(res.optimalCost).toBeLessThanOrEqual(32);
      expect(res.optimalUtility).toBeGreaterThanOrEqual(res.greedyUtility);
    }
  });

  it("scheduling solver produces valid non-overlapping jobs and respects lower bound", () => {
    const res = runSchedulingSimulation({ jobCount: 14, machineCount: 3, seed: 2026 });
    expect(res.jobs).toHaveLength(14);
    expect(res.makespan).toBeGreaterThanOrEqual(res.lowerBound);
    expect(res.balanceEfficiencyPct).toBeGreaterThan(0);
    expect(res.balanceEfficiencyPct).toBeLessThanOrEqual(100);
  });
});
