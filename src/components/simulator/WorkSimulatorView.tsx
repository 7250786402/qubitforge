"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Download,
  GitCompare,
  Play,
  RotateCcw,
  Save,
  CheckCircle2,
  FlaskConical,
  Share2,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  Card,
  DARK_TOOLTIP_PROPS,
  OriginBadge,
  SectionHeader,
} from "@/components/ui/primitives";
import { useStore } from "@/components/providers/StoreProvider";
import {
  runAllocationSimulation,
  runPortfolioSimulation,
  runRouteSimulation,
  runSchedulingSimulation,
  type AllocationResult,
  type PortfolioResult,
  type RouteResult,
  type SchedulingResult,
} from "@/lib/simulator";
import type { SimulationType } from "@/lib/store/types";

type AnySimResult = PortfolioResult | RouteResult | AllocationResult | SchedulingResult;

interface PinnedRun {
  label: string;
  problemType: SimulationType;
  summary: Record<string, number | string | boolean>;
}

const PROBLEM_TABS: Array<{ id: SimulationType; label: string; subtitle: string }> = [
  { id: "portfolio", label: "Portfolio (QUBO)", subtitle: "Markowitz binary selection" },
  { id: "route", label: "Route (TSP)", subtitle: "Nearest-neighbor + 2-opt" },
  { id: "allocation", label: "Resource Allocation", subtitle: "Exact DP knapsack vs greedy" },
  { id: "scheduling", label: "Job Scheduling", subtitle: "LPT makespan minimization" },
];

function summarizeResult(res: AnySimResult): Record<string, number | string | boolean> {
  if (res.problemType === "portfolio") {
    return {
      objective: res.objectiveValue,
      returnPct: `${res.expectedReturnPct}%`,
      riskPct: `${res.portfolioRiskPct}%`,
      selected: `${res.selectedCount}/${res.params.budgetCount}`,
      budgetOk: res.budgetSatisfied,
      durationMs: res.durationMs,
    };
  }
  if (res.problemType === "route") {
    return {
      initialDist: res.initialDistance,
      optimizedDist: res.optimizedDistance,
      improvementPct: `${res.improvementPct}%`,
      swaps: res.swapsApplied,
      durationMs: res.durationMs,
    };
  }
  if (res.problemType === "allocation") {
    return {
      optimalUtility: res.optimalUtility,
      greedyUtility: res.greedyUtility,
      gainPct: `${res.gainOverGreedyPct}%`,
      budgetUsed: `${res.optimalCost}/${res.params.budgetCapacity}`,
      durationMs: res.durationMs,
    };
  }
  return {
    makespan: res.makespan,
    lowerBound: res.lowerBound,
    efficiencyPct: `${res.balanceEfficiencyPct}%`,
    machines: res.params.machineCount,
    durationMs: res.durationMs,
  };
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function WorkSimulatorView() {
  const searchParams = useSearchParams();
  const loadId = searchParams.get("load");
  const { store, saveSimulation } = useStore();

  const [problemType, setProblemType] = useState<SimulationType>("portfolio");
  const [title, setTitle] = useState("Portfolio QUBO Experiment");
  const [seed, setSeed] = useState(42);

  // Portfolio params
  const [assetCount, setAssetCount] = useState(8);
  const [budgetCount, setBudgetCount] = useState(4);
  const [riskAversion, setRiskAversion] = useState(0.65);
  const [penaltyWeight, setPenaltyWeight] = useState(1.2);
  const [iterations, setIterations] = useState(400);

  // Route params
  const [nodeCount, setNodeCount] = useState(10);
  const [twoOptPasses, setTwoOptPasses] = useState(12);

  // Allocation params
  const [itemCount, setItemCount] = useState(10);
  const [budgetCapacity, setBudgetCapacity] = useState(35);

  // Scheduling params
  const [jobCount, setJobCount] = useState(12);
  const [machineCount, setMachineCount] = useState(3);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AnySimResult | null>(null);
  const [pinnedA, setPinnedA] = useState<PinnedRun | null>(null);
  const [pinnedB, setPinnedB] = useState<PinnedRun | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const executeSimulation = useCallback(
    (type: SimulationType, overrideSeed?: number) => {
      const s = overrideSeed ?? seed;
      setRunning(true);
      setProgress(15);
      setSaveMessage(null);

      // Brief stepped visual feedback while running pure deterministic solver
      setTimeout(() => setProgress(55), 80);
      setTimeout(() => {
        let computed: AnySimResult;
        if (type === "portfolio") {
          computed = runPortfolioSimulation({
            assetCount,
            budgetCount,
            riskAversion,
            penaltyWeight,
            iterations,
            seed: s,
          });
        } else if (type === "route") {
          computed = runRouteSimulation({ nodeCount, twoOptPasses, seed: s });
        } else if (type === "allocation") {
          computed = runAllocationSimulation({ itemCount, budgetCapacity, seed: s });
        } else {
          computed = runSchedulingSimulation({ jobCount, machineCount, seed: s });
        }
        setResult(computed);
        setProgress(100);
        setRunning(false);
      }, 220);
    },
    [
      seed,
      assetCount,
      budgetCount,
      riskAversion,
      penaltyWeight,
      iterations,
      nodeCount,
      twoOptPasses,
      itemCount,
      budgetCapacity,
      jobCount,
      machineCount,
    ]
  );

  // Run initial default simulation on mount
  useEffect(() => {
    if (!loadId && !result) {
      setResult(
        runPortfolioSimulation({
          assetCount: 8,
          budgetCount: 4,
          riskAversion: 0.65,
          penaltyWeight: 1.2,
          iterations: 400,
          seed: 42,
        })
      );
      setProgress(100);
    }
  }, [loadId, result]);

  // Load saved simulation if ?load=id is provided
  useEffect(() => {
    if (!loadId) return;
    const found = store.simulations.find((s) => s.id === loadId);
    if (!found) return;
    setProblemType(found.problemType);
    setTitle(found.title);
    setSeed(found.seed);
    const p = found.parameters as Record<string, number>;
    if (found.problemType === "portfolio") {
      if (p.assetCount) setAssetCount(p.assetCount);
      if (p.budgetCount) setBudgetCount(p.budgetCount);
      if (p.riskAversion) setRiskAversion(p.riskAversion);
      if (p.penaltyWeight) setPenaltyWeight(p.penaltyWeight);
      if (p.iterations) setIterations(p.iterations);
    } else if (found.problemType === "route") {
      if (p.nodeCount) setNodeCount(p.nodeCount);
      if (p.twoOptPasses) setTwoOptPasses(p.twoOptPasses);
    } else if (found.problemType === "allocation") {
      if (p.itemCount) setItemCount(p.itemCount);
      if (p.budgetCapacity) setBudgetCapacity(p.budgetCapacity);
    } else if (found.problemType === "scheduling") {
      if (p.jobCount) setJobCount(p.jobCount);
      if (p.machineCount) setMachineCount(p.machineCount);
    }
    setResult(found.resultPayload as unknown as AnySimResult);
    setProgress(100);
  }, [loadId, store.simulations]);

  const switchTab = (tab: SimulationType) => {
    setProblemType(tab);
    setSaveMessage(null);
    const defaultTitles: Record<SimulationType, string> = {
      portfolio: "Portfolio QUBO Experiment",
      route: "Route 2-Opt Experiment",
      allocation: "Resource Allocation DP Run",
      scheduling: "Job Scheduling LPT Run",
    };
    setTitle(defaultTitles[tab]);
    if (tab === "portfolio") setResult(runPortfolioSimulation({ assetCount, budgetCount, riskAversion, penaltyWeight, iterations, seed }));
    if (tab === "route") setResult(runRouteSimulation({ nodeCount, twoOptPasses, seed }));
    if (tab === "allocation") setResult(runAllocationSimulation({ itemCount, budgetCapacity, seed }));
    if (tab === "scheduling") setResult(runSchedulingSimulation({ jobCount, machineCount, seed }));
  };

  const handleSave = async () => {
    if (!result) return;
    try {
      await saveSimulation({
        title: title.trim() || `${problemType} run #${seed}`,
        problemType: result.problemType,
        seed: result.params.seed,
        parameters: result.params as unknown as Record<string, unknown>,
        resultSummary: summarizeResult(result),
        resultPayload: result as unknown as Record<string, unknown>,
      });
      setSaveMessage("Saved to Activity & History.");
    } catch {
      setSaveMessage("Failed to save simulation.");
    }
  };

  const pinComparison = (slot: "A" | "B") => {
    if (!result) return;
    const pinned: PinnedRun = {
      label: `${title} (seed ${result.params.seed})`,
      problemType: result.problemType,
      summary: summarizeResult(result),
    };
    if (slot === "A") setPinnedA(pinned);
    else setPinnedB(pinned);
  };

  const exportJson = () => {
    if (!result) return;
    downloadFile(
      JSON.stringify({ title, savedAt: new Date().toISOString(), result }, null, 2),
      `qubitforge-${result.problemType}-seed-${result.params.seed}.json`,
      "application/json"
    );
  };

  const exportCsv = () => {
    if (!result) return;
    let csv = "";
    if (result.problemType === "portfolio") {
      csv = "id,label,expected_return_pct,volatility_pct,selected\n" +
        result.assets.map((a) => `${a.id},"${a.label}",${a.expectedReturnPct},${a.volatilityPct},${a.selected}`).join("\n");
    } else if (result.problemType === "allocation") {
      csv = "id,name,cost,utility,ratio,optimal,greedy\n" +
        result.items.map((i) => `${i.id},"${i.name}",${i.cost},${i.utility},${i.ratio},${i.selectedOptimal},${i.selectedGreedy}`).join("\n");
    } else if (result.problemType === "scheduling") {
      csv = "id,machine,duration,start,end\n" +
        result.jobs.map((j) => `${j.id},${j.machine},${j.duration},${j.start},${j.end}`).join("\n");
    } else {
      csv = "order,node_id,label,x,y\n" +
        result.optimizedTour.map((id, idx) => {
          const n = result.nodes[id];
          return `${idx + 1},${n.id},"${n.label}",${n.x},${n.y}`;
        }).join("\n");
    }
    downloadFile(csv, `qubitforge-${result.problemType}-seed-${result.params.seed}.csv`, "text/csv");
  };

  const handleCopyShareLink = async () => {
    const qs = new URLSearchParams({
      type: problemType,
      seed: String(seed),
    });
    if (problemType === "portfolio") {
      qs.set("n", String(assetCount));
      qs.set("b", String(budgetCount));
      qs.set("lambda", String(riskAversion));
    } else if (problemType === "route") {
      qs.set("nodes", String(nodeCount));
    } else if (problemType === "allocation") {
      qs.set("items", String(itemCount));
      qs.set("cap", String(budgetCapacity));
    } else {
      qs.set("jobs", String(jobCount));
      qs.set("machines", String(machineCount));
    }
    const url = `${window.location.origin}/simulator?${qs.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setSaveMessage("Shareable simulation link copied.");
    } catch {
      setSaveMessage("Could not access clipboard.");
    }
  };

  const loadParamType = searchParams.get("type");
  useEffect(() => {
    if (loadId || !loadParamType) return;
    if (
      loadParamType === "portfolio" ||
      loadParamType === "route" ||
      loadParamType === "allocation" ||
      loadParamType === "scheduling"
    ) {
      const s = Number(searchParams.get("seed")) || 42;
      setProblemType(loadParamType);
      setSeed(s);
      if (loadParamType === "portfolio") {
        const n = Number(searchParams.get("n")) || 8;
        const b = Number(searchParams.get("b")) || 4;
        const lam = Number(searchParams.get("lambda")) || 0.65;
        setAssetCount(n);
        setBudgetCount(b);
        setRiskAversion(lam);
        setResult(runPortfolioSimulation({ assetCount: n, budgetCount: b, riskAversion: lam, seed: s }));
      } else if (loadParamType === "route") {
        const nodes = Number(searchParams.get("nodes")) || 10;
        setNodeCount(nodes);
        setResult(runRouteSimulation({ nodeCount: nodes, seed: s }));
      } else if (loadParamType === "allocation") {
        const items = Number(searchParams.get("items")) || 10;
        const cap = Number(searchParams.get("cap")) || 35;
        setItemCount(items);
        setBudgetCapacity(cap);
        setResult(runAllocationSimulation({ itemCount: items, budgetCapacity: cap, seed: s }));
      } else {
        const jobs = Number(searchParams.get("jobs")) || 12;
        const machines = Number(searchParams.get("machines")) || 3;
        setJobCount(jobs);
        setMachineCount(machines);
        setResult(runSchedulingSimulation({ jobCount: jobs, machineCount: machines, seed: s }));
      }
      setProgress(100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadId, loadParamType]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Work Simulator"
        description="Seeded local optimization playground for exploring problem classes relevant to QMS PoUW."
        badge={<OriginBadge origin="simulation" label="LOCAL SIMULATION" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleCopyShareLink()}>
              <Share2 className="h-3.5 w-3.5" /> Share Link
            </Button>
            <Button variant="secondary" size="sm" onClick={exportJson} disabled={!result}>
              <Download className="h-3.5 w-3.5" /> JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!result}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={handleSave} disabled={!result}>
              <Save className="h-3.5 w-3.5" /> Save Experiment
            </Button>
          </div>
        }
      />

      {/* Explicit Local Simulation Disclaimer */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <FlaskConical className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>LOCAL SIMULATION — NOT LIVE QMS COMPUTATION:</strong> These solvers run
          deterministically in your browser for educational exploration. They are{" "}
          <strong>not</strong> submitted to the QMS blockchain and do not represent real PoUW
          marketplace jobs (which are planned for QMS v2).
        </p>
      </div>

      {/* Problem Type Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PROBLEM_TABS.map((tab) => {
          const active = problemType === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`text-left rounded-xl p-3.5 border transition-colors ${
                active
                  ? "bg-brand-light border-brand-deep"
                  : "bg-white border-brand-border hover:border-brand/50"
              }`}
            >
              <div className="text-sm font-semibold text-ink">{tab.label}</div>
              <div className="text-[11.5px] text-ink-secondary mt-0.5">{tab.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Controls + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls Column */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Parameters</h2>
            <OriginBadge origin="simulation" label="Seeded Deterministic" />
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-ink">Experiment Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-brand-border bg-white focus:border-brand focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-ink">Random Seed (Reproducibility)</span>
              <input
                type="number"
                min={1}
                max={999999}
                value={seed}
                onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-9 px-3 rounded-lg border border-brand-border bg-white font-mono focus:border-brand focus:outline-none"
              />
            </label>

            {problemType === "portfolio" && (
              <>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Assets (n)</span>
                    <span className="font-mono text-brand-deep">{assetCount}</span>
                  </div>
                  <input type="range" min={4} max={12} value={assetCount} onChange={(e) => {
                    const n = Number(e.target.value);
                    setAssetCount(n);
                    if (budgetCount > n) setBudgetCount(Math.max(1, Math.floor(n / 2)));
                  }} className="w-full accent-brand" />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Target Portfolio Size (B)</span>
                    <span className="font-mono text-brand-deep">{budgetCount}</span>
                  </div>
                  <input type="range" min={1} max={assetCount} value={budgetCount} onChange={(e) => setBudgetCount(Number(e.target.value))} className="w-full accent-brand" />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Risk Aversion (λ)</span>
                    <span className="font-mono text-brand-deep">{riskAversion}</span>
                  </div>
                  <input type="range" min={0.1} max={2.5} step={0.05} value={riskAversion} onChange={(e) => setRiskAversion(Number(e.target.value))} className="w-full accent-brand" />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Constraint Penalty (P)</span>
                    <span className="font-mono text-brand-deep">{penaltyWeight}</span>
                  </div>
                  <input type="range" min={0.2} max={5.0} step={0.1} value={penaltyWeight} onChange={(e) => setPenaltyWeight(Number(e.target.value))} className="w-full accent-brand" />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Annealing Iterations</span>
                    <span className="font-mono text-brand-deep">{iterations}</span>
                  </div>
                  <input type="range" min={80} max={2000} step={40} value={iterations} onChange={(e) => setIterations(Number(e.target.value))} className="w-full accent-brand" />
                </label>
              </>
            )}

            {problemType === "route" && (
              <>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Stops (Nodes)</span>
                    <span className="font-mono text-brand-deep">{nodeCount}</span>
                  </div>
                  <input type="range" min={5} max={20} value={nodeCount} onChange={(e) => setNodeCount(Number(e.target.value))} className="w-full accent-brand" />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">2-Opt Passes</span>
                    <span className="font-mono text-brand-deep">{twoOptPasses}</span>
                  </div>
                  <input type="range" min={1} max={50} value={twoOptPasses} onChange={(e) => setTwoOptPasses(Number(e.target.value))} className="w-full accent-brand" />
                </label>
              </>
            )}

            {problemType === "allocation" && (
              <>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Candidate Workloads</span>
                    <span className="font-mono text-brand-deep">{itemCount}</span>
                  </div>
                  <input type="range" min={4} max={14} value={itemCount} onChange={(e) => setItemCount(Number(e.target.value))} className="w-full accent-brand" />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Compute Budget Capacity</span>
                    <span className="font-mono text-brand-deep">{budgetCapacity}</span>
                  </div>
                  <input type="range" min={10} max={100} value={budgetCapacity} onChange={(e) => setBudgetCapacity(Number(e.target.value))} className="w-full accent-brand" />
                </label>
              </>
            )}

            {problemType === "scheduling" && (
              <>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Jobs</span>
                    <span className="font-mono text-brand-deep">{jobCount}</span>
                  </div>
                  <input type="range" min={4} max={24} value={jobCount} onChange={(e) => setJobCount(Number(e.target.value))} className="w-full accent-brand" />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-ink">Solver Nodes (Machines)</span>
                    <span className="font-mono text-brand-deep">{machineCount}</span>
                  </div>
                  <input type="range" min={2} max={6} value={machineCount} onChange={(e) => setMachineCount(Number(e.target.value))} className="w-full accent-brand" />
                </label>
              </>
            )}
          </div>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-ink-secondary">
              <span>Solver Progress</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-brand-light overflow-hidden border border-brand-border">
              <div
                className="h-full bg-brand-deep transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button className="flex-1 min-w-0 px-3" size="sm" onClick={() => executeSimulation(problemType)} disabled={running}>
              <Play className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{running ? "Running…" : "Run Simulation"}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="shrink-0"
              aria-label="Randomize seed and run"
              title="Randomize seed & run"
              onClick={() => {
                const next = ((seed * 1664525 + 1013904223) % 9000) + 100;
                setSeed(next);
                executeSimulation(problemType, next);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-brand-border">
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              title="Pin current run as Config A"
              onClick={() => pinComparison("A")}
            >
              <GitCompare className="h-3.5 w-3.5 shrink-0" />
              Pin A
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              title="Pin current run as Config B"
              onClick={() => pinComparison("B")}
            >
              <GitCompare className="h-3.5 w-3.5 shrink-0" />
              Pin B
            </Button>
          </div>

          {saveMessage && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {saveMessage}
            </div>
          )}
        </Card>

        {/* Results Column */}
        <div className="lg:col-span-2 space-y-6">
          {result?.problemType === "portfolio" && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">
                    Objective <span className="normal-case font-mono">(xᵀQx)</span>
                  </div>
                  <div className="font-mono text-xl font-semibold text-brand-deep mt-1">{result.objectiveValue}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Exp. Return</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.expectedReturnPct}%</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Volatility</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.portfolioRiskPct}%</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Budget Match</div>
                  <div className={`font-mono text-xl font-semibold mt-1 ${result.budgetSatisfied ? "text-emerald-700" : "text-amber-700"}`}>
                    {result.selectedCount}/{result.params.budgetCount}
                  </div>
                </Card>
              </div>

              <Card>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">QUBO Energy Convergence</h3>
                    <p className="text-xs text-ink-secondary">
                      Winning bitstring: <span className="font-mono text-brand-deep">[{result.bitstring.join("")}]</span> · {result.durationMs} ms
                    </p>
                  </div>
                  <OriginBadge origin="simulation" label="Local" />
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={result.convergence} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE8" vertical={false} />
                      <XAxis dataKey="step" tick={{ fontSize: 11, fill: "#71717A" }} axisLine={{ stroke: "#F1DCE8" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#71717A" }} axisLine={false} />
                      <Tooltip {...DARK_TOOLTIP_PROPS} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Area type="monotone" dataKey="bestEnergy" stroke="#DB2777" fill="#FCE7F3" strokeWidth={2} name="Best Energy" isAnimationActive={false} />
                      <Line type="monotone" dataKey="energy" stroke="#F472B6" strokeWidth={1.6} strokeDasharray="4 3" dot={false} name="Sampled State" isAnimationActive={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-medium">Asset</th>
                        <th className="px-4 py-2.5 text-right font-medium">Expected Return</th>
                        <th className="px-4 py-2.5 text-right font-medium">Volatility</th>
                        <th className="px-4 py-2.5 text-right font-medium">
                          <span className="normal-case font-mono">xᵢ</span> Selection
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border/60">
                      {result.assets.map((a) => (
                        <tr key={a.id} className={a.selected ? "bg-brand-light/60" : ""}>
                          <td className="px-4 py-2.5 font-medium text-ink">
                            <span className="font-mono text-ink-muted mr-2">{a.id}</span>
                            {a.label}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">{a.expectedReturnPct}%</td>
                          <td className="px-4 py-2.5 text-right font-mono">{a.volatilityPct}%</td>
                          <td className="px-4 py-2.5 text-right">
                            {a.selected ? (
                              <span className="qf-badge-pink text-[10.5px] py-0 px-2">Selected (1)</span>
                            ) : (
                              <span className="text-ink-muted font-mono">0</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          {result?.problemType === "route" && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Optimized Dist</div>
                  <div className="font-mono text-xl font-semibold text-brand-deep mt-1">{result.optimizedDistance}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Initial NN Dist</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.initialDistance}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">2-Opt Gain</div>
                  <div className="font-mono text-xl font-semibold text-emerald-700 mt-1">-{result.improvementPct}%</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Swaps Applied</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.swapsApplied}</div>
                </Card>
              </div>

              <Card>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-ink">Optimized Route Geometry (Local 2-Opt)</h3>
                  <OriginBadge origin="simulation" label="Local" />
                </div>
                <svg viewBox="0 0 100 100" className="w-full h-72 rounded-xl bg-surface-tint border border-brand-border">
                  {/* Optimized Tour */}
                  <polygon
                    points={result.optimizedTour.map((id) => `${result.nodes[id].x},${result.nodes[id].y}`).join(" ")}
                    fill="rgba(252, 231, 243, 0.35)"
                    stroke="#DB2777"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  {result.nodes.map((node, idx) => (
                    <g key={node.id}>
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={idx === 0 ? 2.6 : 1.9}
                        fill={idx === 0 ? "#DB2777" : "#FFFFFF"}
                        stroke="#DB2777"
                        strokeWidth="0.7"
                      />
                      <text x={node.x + 2.4} y={node.y + 1} fontSize="2.7" fill="#18181B">
                        {idx === 0 ? "Depot" : idx}
                      </text>
                    </g>
                  ))}
                </svg>
                <p className="text-xs text-ink-secondary mt-3 font-mono">
                  Tour: {result.optimizedTour.map((i) => (i === 0 ? "Depot" : `S${i}`)).join(" → ")} → Depot
                </p>
              </Card>
            </>
          )}

          {result?.problemType === "allocation" && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Exact DP Utility</div>
                  <div className="font-mono text-xl font-semibold text-brand-deep mt-1">{result.optimalUtility}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Greedy Baseline</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.greedyUtility}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Gain vs Greedy</div>
                  <div className="font-mono text-xl font-semibold text-emerald-700 mt-1">+{result.gainOverGreedyPct}%</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Capacity Used</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.optimalCost}/{result.params.budgetCapacity}</div>
                </Card>
              </div>
              <Card className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-medium">Workload</th>
                        <th className="px-4 py-2.5 text-right font-medium">Cost</th>
                        <th className="px-4 py-2.5 text-right font-medium">Utility</th>
                        <th className="px-4 py-2.5 text-right font-medium">Ratio</th>
                        <th className="px-4 py-2.5 text-right font-medium">DP Exact</th>
                        <th className="px-4 py-2.5 text-right font-medium">Greedy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-border/60">
                      {result.items.map((item) => (
                        <tr key={item.id} className={item.selectedOptimal ? "bg-brand-light/60" : ""}>
                          <td className="px-4 py-2.5 font-medium text-ink">{item.name}</td>
                          <td className="px-4 py-2.5 text-right font-mono">{item.cost}</td>
                          <td className="px-4 py-2.5 text-right font-mono">{item.utility}</td>
                          <td className="px-4 py-2.5 text-right font-mono">{item.ratio}</td>
                          <td className="px-4 py-2.5 text-right">
                            {item.selectedOptimal ? <span className="qf-badge-pink text-[10px] py-0 px-2">Picked</span> : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right text-ink-secondary">
                            {item.selectedGreedy ? "Picked" : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          {result?.problemType === "scheduling" && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Makespan</div>
                  <div className="font-mono text-xl font-semibold text-brand-deep mt-1">{result.makespan} u</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Lower Bound</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.lowerBound} u</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Balance Efficiency</div>
                  <div className="font-mono text-xl font-semibold text-emerald-700 mt-1">{result.balanceEfficiencyPct}%</div>
                </Card>
                <Card className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-ink-secondary">Machines</div>
                  <div className="font-mono text-xl font-semibold text-ink mt-1">{result.params.machineCount}</div>
                </Card>
              </div>
              <Card className="space-y-3">
                <h3 className="text-sm font-semibold text-ink">Parallel Solver Gantt Schedule</h3>
                <div className="space-y-2.5">
                  {Array.from({ length: result.params.machineCount }, (_, m) => {
                    const mJobs = result.jobs.filter((j) => j.machine === m);
                    return (
                      <div key={m} className="space-y-1">
                        <div className="flex justify-between text-[11px] text-ink-secondary">
                          <span className="font-medium text-ink">Node {m + 1}</span>
                          <span className="font-mono">Load: {result.machineLoads[m]} u</span>
                        </div>
                        <div className="flex w-full h-8 rounded-lg bg-brand-light border border-brand-border overflow-hidden">
                          {mJobs.map((j, idx) => (
                            <div
                              key={j.id}
                              style={{ width: `${(j.duration / Math.max(1, result.makespan)) * 100}%` }}
                              title={`${j.id}: ${j.duration}u (${j.start}→${j.end})`}
                              className={`h-full flex items-center justify-center text-[10px] font-mono font-semibold border-r border-white/60 ${
                                idx % 2 === 0 ? "bg-brand text-white" : "bg-brand-deep text-white"
                              }`}
                            >
                              {j.id}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </>
          )}

          {/* Side-by-side Pinned Configuration Comparison */}
          {(pinnedA || pinnedB) && (
            <Card tinted>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-ink">Configuration Comparison</h3>
                <Button variant="ghost" size="sm" onClick={() => { setPinnedA(null); setPinnedB(null); }}>
                  Clear
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {[
                  { tag: "Config A", data: pinnedA },
                  { tag: "Config B", data: pinnedB },
                ].map(({ tag, data: item }) => (
                  <div key={tag} className="rounded-xl bg-white border border-brand-border p-3.5 space-y-1.5">
                    <div className="font-semibold text-brand-deep">{tag}</div>
                    {item ? (
                      <>
                        <div className="text-ink font-medium">{item.label}</div>
                        <div className="text-ink-secondary capitalize">Problem: {item.problemType}</div>
                        <dl className="pt-2 border-t border-brand-border/60 space-y-1">
                          {Object.entries(item.summary).map(([k, v]) => (
                            <div key={k} className="flex justify-between">
                              <span className="text-ink-secondary">{k}</span>
                              <span className="font-mono text-ink">{String(v)}</span>
                            </div>
                          ))}
                        </dl>
                      </>
                    ) : (
                      <div className="text-ink-muted py-4">Click &quot;Pin as {tag}&quot; to compare.</div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
