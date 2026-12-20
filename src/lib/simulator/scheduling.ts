/**
 * Deterministic Parallel-Machine Job Scheduling (Makespan Minimization)
 * using Longest Processing Time first (LPT) + local swap improvement.
 * Clearly labeled LOCAL SIMULATION.
 */

import { clampNumber, createSeededRng } from "./prng";

export interface SchedulingParams {
  jobCount: number;
  machineCount: number;
  seed: number;
}

export interface ScheduledJob {
  id: string;
  duration: number;
  machine: number;
  start: number;
  end: number;
}

export interface SchedulingResult {
  origin: "local_simulation";
  problemType: "scheduling";
  params: SchedulingParams;
  jobs: ScheduledJob[];
  machineLoads: number[];
  makespan: number;
  lowerBound: number;
  balanceEfficiencyPct: number;
  durationMs: number;
}

export function runSchedulingSimulation(raw: Partial<SchedulingParams>): SchedulingResult {
  const start = performance.now();
  const params: SchedulingParams = {
    jobCount: Math.round(clampNumber(raw.jobCount ?? 12, 4, 24, 12)),
    machineCount: Math.round(clampNumber(raw.machineCount ?? 3, 2, 6, 3)),
    seed: Math.round(clampNumber(raw.seed ?? 2026, 1, 999999, 2026)),
  };

  const rng = createSeededRng(params.seed);
  const rawJobs = Array.from({ length: params.jobCount }, (_, i) => ({
    id: `J${i + 1}`,
    duration: Math.round(2 + rng() * 14),
  }));

  // LPT assignment: sort descending by duration
  const sorted = [...rawJobs].sort((a, b) => b.duration - a.duration || a.id.localeCompare(b.id));
  const buckets: Array<Array<{ id: string; duration: number }>> = Array.from(
    { length: params.machineCount },
    () => []
  );
  const loads = Array(params.machineCount).fill(0);

  for (const job of sorted) {
    let minIdx = 0;
    for (let m = 1; m < params.machineCount; m++) {
      if (loads[m] < loads[minIdx]) minIdx = m;
    }
    buckets[minIdx].push(job);
    loads[minIdx] += job.duration;
  }

  // Deterministic local move improvement: shift a job off the heaviest machine if makespan improves
  let improved = true;
  let guard = 0;
  while (improved && guard < 30) {
    improved = false;
    guard += 1;
    const maxLoad = Math.max(...loads);
    const heavyIdx = loads.indexOf(maxLoad);

    for (let j = 0; j < buckets[heavyIdx].length; j++) {
      const job = buckets[heavyIdx][j];
      for (let m = 0; m < params.machineCount; m++) {
        if (m === heavyIdx) continue;
        if (loads[m] + job.duration < maxLoad) {
          buckets[heavyIdx].splice(j, 1);
          buckets[m].push(job);
          loads[heavyIdx] -= job.duration;
          loads[m] += job.duration;
          improved = true;
          break;
        }
      }
      if (improved) break;
    }
  }

  const scheduled: ScheduledJob[] = [];
  for (let m = 0; m < params.machineCount; m++) {
    let cursor = 0;
    for (const job of buckets[m]) {
      scheduled.push({
        id: job.id,
        duration: job.duration,
        machine: m,
        start: cursor,
        end: cursor + job.duration,
      });
      cursor += job.duration;
    }
  }

  const totalWork = rawJobs.reduce((s, j) => s + j.duration, 0);
  const maxJob = Math.max(...rawJobs.map((j) => j.duration));
  const lowerBound = Math.max(maxJob, Math.ceil(totalWork / params.machineCount));
  const makespan = Math.max(...loads);
  const efficiency = (totalWork / (makespan * params.machineCount)) * 100;

  return {
    origin: "local_simulation",
    problemType: "scheduling",
    params,
    jobs: scheduled,
    machineLoads: loads,
    makespan,
    lowerBound,
    balanceEfficiencyPct: Number(efficiency.toFixed(1)),
    durationMs: Number((performance.now() - start).toFixed(2)),
  };
}
