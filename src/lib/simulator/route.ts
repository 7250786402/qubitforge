/**
 * Deterministic Route Optimization (TSP) using Nearest-Neighbor + 2-opt local search.
 * Clearly labeled LOCAL SIMULATION.
 */

import { clampNumber, createSeededRng } from "./prng";

export interface RouteParams {
  nodeCount: number;
  twoOptPasses: number;
  seed: number;
}

export interface RouteNode {
  id: number;
  label: string;
  x: number;
  y: number;
}

export interface RouteResult {
  origin: "local_simulation";
  problemType: "route";
  params: RouteParams;
  nodes: RouteNode[];
  initialTour: number[];
  optimizedTour: number[];
  initialDistance: number;
  optimizedDistance: number;
  improvementPct: number;
  swapsApplied: number;
  convergence: Array<{ step: number; energy: number; bestEnergy: number }>;
  durationMs: number;
}

function dist(a: RouteNode, b: RouteNode): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function tourDistance(tour: number[], nodes: RouteNode[]): number {
  let total = 0;
  for (let i = 0; i < tour.length; i++) {
    const a = nodes[tour[i]];
    const b = nodes[tour[(i + 1) % tour.length]];
    total += dist(a, b);
  }
  return total;
}

export function runRouteSimulation(raw: Partial<RouteParams>): RouteResult {
  const start = performance.now();
  const params: RouteParams = {
    nodeCount: Math.round(clampNumber(raw.nodeCount ?? 10, 5, 20, 10)),
    twoOptPasses: Math.round(clampNumber(raw.twoOptPasses ?? 12, 1, 50, 12)),
    seed: Math.round(clampNumber(raw.seed ?? 101, 1, 999999, 101)),
  };

  const rng = createSeededRng(params.seed);
  const nodes: RouteNode[] = Array.from({ length: params.nodeCount }, (_, i) => ({
    id: i,
    label: i === 0 ? "Depot" : `Stop ${i}`,
    x: Number((10 + rng() * 80).toFixed(1)),
    y: Number((10 + rng() * 80).toFixed(1)),
  }));

  // Nearest-neighbor baseline tour
  const visited = new Set<number>([0]);
  const initialTour = [0];
  while (initialTour.length < nodes.length) {
    const last = nodes[initialTour[initialTour.length - 1]];
    let bestNext = -1;
    let bestDist = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (visited.has(i)) continue;
      const d = dist(last, nodes[i]);
      if (d < bestDist) {
        bestDist = d;
        bestNext = i;
      }
    }
    visited.add(bestNext);
    initialTour.push(bestNext);
  }

  const initialDistance = tourDistance(initialTour, nodes);
  const tour = [...initialTour];
  let bestDistance = initialDistance;
  let swapsApplied = 0;
  const convergence: Array<{ step: number; energy: number; bestEnergy: number }> = [
    { step: 0, energy: Number(initialDistance.toFixed(2)), bestEnergy: Number(initialDistance.toFixed(2)) },
  ];

  // Deterministic 2-opt improvement
  for (let pass = 1; pass <= params.twoOptPasses; pass++) {
    let improved = false;
    for (let i = 1; i < tour.length - 1; i++) {
      for (let j = i + 1; j < tour.length; j++) {
        const candidate = [
          ...tour.slice(0, i),
          ...tour.slice(i, j + 1).reverse(),
          ...tour.slice(j + 1),
        ];
        const candDist = tourDistance(candidate, nodes);
        if (candDist + 1e-6 < bestDistance) {
          tour.splice(0, tour.length, ...candidate);
          bestDistance = candDist;
          swapsApplied += 1;
          improved = true;
          convergence.push({
            step: swapsApplied,
            energy: Number(candDist.toFixed(2)),
            bestEnergy: Number(candDist.toFixed(2)),
          });
        }
      }
    }
    if (!improved) break;
  }

  const improvementPct =
    initialDistance > 0 ? ((initialDistance - bestDistance) / initialDistance) * 100 : 0;

  return {
    origin: "local_simulation",
    problemType: "route",
    params,
    nodes,
    initialTour,
    optimizedTour: tour,
    initialDistance: Number(initialDistance.toFixed(2)),
    optimizedDistance: Number(bestDistance.toFixed(2)),
    improvementPct: Number(improvementPct.toFixed(2)),
    swapsApplied,
    convergence,
    durationMs: Number((performance.now() - start).toFixed(2)),
  };
}
