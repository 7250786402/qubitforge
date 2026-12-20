"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  Button,
  Card,
  OriginBadge,
  SectionHeader,
  Skeleton,
} from "@/components/ui/primitives";
import {
  QMS_DATA_AVAILABILITY,
  QMS_SIGNATURE_ALGORITHMS,
  QMS_TESTNET,
} from "@/lib/qms/constants";
import { formatInteger, formatTimestamp } from "@/lib/qms/format";
import type { QmsNetworkStatus } from "@/lib/qms/types";

const LAYERS = [
  {
    id: "network",
    name: "Network Layer",
    engine: "Ethereum-derived P2P",
    pqStatus: "Transport / peer discovery",
    badge: "confirmed" as const,
    description:
      "Handles peer discovery, P2P gossip, block dissemination, and state catch-up for joining or lagging nodes.",
  },
  {
    id: "consensus",
    name: "Consensus Layer",
    engine: "Casimir · PoUW (QUBO)",
    pqStatus: "Work-based (quantum-resistant by design)",
    badge: "confirmed" as const,
    description:
      "Orders transactions into blocks using Proof-of-Useful-Work chunk lotteries over QUBO solver runs. Chain selection follows cumulative computational work rather than signatures or staking.",
  },
  {
    id: "finality",
    name: "Finality Layer",
    engine: "Hybrid ML-DSA-44 + Ed25519",
    pqStatus: "Hybrid post-quantum finality",
    badge: "confirmed" as const,
    description:
      "Explicit finality where a proof is valid ONLY if both NIST FIPS 204 ML-DSA-44 (lattice PQ) and Ed25519 verify. Currently operated by a permissioned finalizer set on Testnet v1 without staking.",
  },
  {
    id: "execution",
    name: "Execution Layer",
    engine: "Reth fork (EVM compatible)",
    pqStatus: "Classical secp256k1 user signatures",
    badge: "planned" as const,
    description:
      "Processes smart contracts and EIP-1559 fees (in QMS). Inherits Ethereum's classical ECDSA account model — user wallets are NOT yet post-quantum resistant until execution-layer upgrades ship.",
  },
] as const;

const LIFECYCLE_STEPS = [
  {
    step: 1,
    title: "Transaction Signed",
    detail: "User signs EVM tx (type 0/1/2/4; type-3 blobs rejected) with secp256k1 ECDSA wallet.",
  },
  {
    step: 2,
    title: "Casimir PoUW Chunk Lottery",
    detail: "Miners run randomized QUBO solvers in chunks, hashing solver state until below target.",
  },
  {
    step: 3,
    title: "Block Proposed (Unfinalized)",
    detail: "Winning block enters canonical heaviest chain. Shown as Unfinalized on QMSscan.",
  },
  {
    step: 4,
    title: "Hybrid PQ Finality Vote",
    detail: "Finalizers co-sign with BOTH ML-DSA-44 (PQ) and Ed25519 (classical) signatures.",
  },
  {
    step: 5,
    title: "Permanent Finalization",
    detail: "Proof included on-chain; safe & finalized RPC tags advance together. Cannot be rolled back.",
  },
] as const;

export function QuantumSecurityLabView() {
  const [status, setStatus] = useState<QmsNetworkStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeLayerId, setActiveLayerId] = useState<string>("finality");
  const [activeStep, setActiveStep] = useState<number>(4);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/qms/diagnostics?flush=0", { cache: "no-store" });
      const json = (await res.json()) as { status: QmsNetworkStatus | null };
      setStatus(json.status);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const activeLayer = LAYERS.find((l) => l.id === activeLayerId) ?? LAYERS[2];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Quantum Security Lab"
        description="Technical breakdown of QMS hybrid post-quantum finality, cryptographic layers, and honest threat-model boundaries."
        badge={<OriginBadge origin="confirmed" label="Docs-Verified Spec" />}
        actions={
          <Button variant="secondary" size="sm" onClick={loadStatus} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Verify Live Finality
          </Button>
        }
      />

      {/* Crucial Accuracy Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <p>
          <strong>Important security accuracy note:</strong> Do not assume the entire blockchain or all
          user accounts are quantum-proof. QMS&apos;s <strong>consensus layer</strong> (work-based) and{" "}
          <strong>finality layer</strong> (hybrid ML-DSA-44 + Ed25519) provide quantum-resistant
          properties, while the <strong>EVM execution layer</strong> still relies on classical{" "}
          <span className="font-mono">secp256k1</span> signatures for wallets and transactions.
        </p>
      </div>

      {/* Live Finality Verification Card */}
      <Card tinted>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-brand-deep" />
            <h2 className="text-sm font-semibold text-ink">Live RPC Finality Tag Verification</h2>
          </div>
          <OriginBadge origin={status?.connected ? "live" : "unavailable"} label={status?.connected ? "Live QMS RPC" : "Unavailable"} />
        </div>

        {loading && !status ? (
          <Skeleton className="h-20" />
        ) : status?.connected ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl bg-white border border-brand-border p-3.5">
              <div className="text-ink-secondary">Latest Block</div>
              <div className="font-mono text-lg font-semibold text-ink mt-1">
                #{status.latestBlock ? formatInteger(status.latestBlock.number) : "—"}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5">Unfinalized head</div>
            </div>
            <div className="rounded-xl bg-white border border-brand-border p-3.5">
              <div className="text-ink-secondary">
                <code className="font-mono text-[11px] text-ink bg-brand-light px-1 py-0.5 rounded border border-brand-border/70">safe</code> Block Tag
              </div>
              <div className="font-mono text-lg font-semibold text-ink mt-1">
                #{status.safeBlock ? formatInteger(status.safeBlock.number) : "—"}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5">QMS maps safe → finalized</div>
            </div>
            <div className="rounded-xl bg-white border border-brand-border p-3.5">
              <div className="text-ink-secondary">
                <code className="font-mono text-[11px] text-ink bg-brand-light px-1 py-0.5 rounded border border-brand-border/70">finalized</code> Block Tag
              </div>
              <div className="font-mono text-lg font-semibold text-brand-deep mt-1">
                #{status.finalizedBlock ? formatInteger(status.finalizedBlock.number) : "—"}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5">
                Lag: {status.finalityLagBlocks ?? "—"} blocks behind head
              </div>
            </div>
            <div className="rounded-xl bg-white border border-brand-border p-3.5">
              <div className="text-ink-secondary">Invariant Check</div>
              <div className="flex items-center gap-1.5 text-sm font-semibold mt-1.5 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {status.safeEqualsFinalized ? "safe === finalized ✓" : "Lagging / syncing"}
              </div>
              <div className="text-[11px] text-ink-muted mt-1">{formatTimestamp(status.fetchedAt)}</div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-secondary">
            Live RPC finality check is currently unavailable. Retry when RPC connectivity resumes.
          </p>
        )}
      </Card>

      {/* Interactive 4-Layer Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-brand-deep" />
            <h2 className="text-sm font-semibold text-ink">QMS 4-Layer Protocol Stack</h2>
          </div>
          <p className="text-xs text-ink-secondary">
            Select a layer to inspect its implementation status and cryptographic assumptions.
          </p>

          <div className="space-y-2.5">
            {LAYERS.map((layer, idx) => {
              const selected = layer.id === activeLayerId;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayerId(layer.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-all ${
                    selected
                      ? "bg-gradient-to-r from-brand-soft/80 to-brand-light/40 border-brand"
                      : "bg-white border-brand-border hover:border-brand/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="h-6 w-6 rounded-lg bg-white border border-brand-border text-xs font-mono font-semibold text-brand-deep flex items-center justify-center">
                        {4 - idx}
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-ink">{layer.name}</div>
                        <div className="text-[11.5px] font-mono text-ink-secondary">{layer.engine}</div>
                      </div>
                    </div>
                    <OriginBadge
                      origin={layer.badge === "confirmed" ? "confirmed" : "planned"}
                      label={layer.pqStatus}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card tinted className="flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-deep">
                Layer Inspector
              </span>
              <Lock className="h-4 w-4 text-brand-deep" />
            </div>
            <h3 className="text-lg font-semibold text-ink">{activeLayer.name}</h3>
            <div className="font-mono text-xs text-ink-secondary">{activeLayer.engine}</div>
            <p className="text-xs text-ink-secondary leading-relaxed">{activeLayer.description}</p>
          </div>
          <div className="pt-3 border-t border-brand-border space-y-1.5 text-xs">
            <div className="font-medium text-ink">Official Reference</div>
            <a
              href={`${QMS_TESTNET.docsUrl}overview/how-qms-works-at-a-glance/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-brand-deep hover:underline"
            >
              How QMS Works at a Glance <ExternalLink className="h-3 w-3" />
            </a>
            <br />
            <a
              href={QMS_TESTNET.whitepaperUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-brand-deep hover:underline"
            >
              QMS White Paper (PDF) <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </Card>
      </div>

      {/* Interactive Transaction-to-Finality Lifecycle */}
      <Card>
        <h2 className="text-sm font-semibold text-ink mb-1">Transaction-to-Finality Lifecycle</h2>
        <p className="text-xs text-ink-secondary mb-4">
          Step through how a transaction moves from wallet signature to hybrid post-quantum finality.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {LIFECYCLE_STEPS.map((item) => {
            const active = activeStep === item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveStep(item.step)}
                className={`text-left rounded-xl p-3.5 border transition-all relative ${
                  active
                    ? "bg-brand-soft/70 border-brand text-ink"
                    : item.step < activeStep
                      ? "bg-emerald-50/50 border-emerald-200 text-ink"
                      : "bg-white border-brand-border text-ink-secondary hover:border-brand/40"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-[11px] font-semibold text-brand-deep">
                    Step {item.step}
                  </span>
                  {item.step < 5 && (
                    <ArrowRight className="h-3 w-3 text-ink-muted hidden md:block" />
                  )}
                </div>
                <div className="text-xs font-semibold text-ink">{item.title}</div>
                <div className="text-[11px] text-ink-secondary mt-1 leading-relaxed">
                  {item.detail}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Signature Algorithms & Status Table */}
      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-brand-border">
          <h2 className="text-sm font-semibold text-ink">Signature Schemes & Roadmap Status</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Distinguishing confirmed QMS v1 implementation from planned roadmap milestones
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Algorithm / Component</th>
                <th className="px-4 py-3 text-left font-medium">Standard</th>
                <th className="px-4 py-3 text-left font-medium">Layer Role</th>
                <th className="px-4 py-3 text-left font-medium">Quantum Posture</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60">
              {QMS_SIGNATURE_ALGORITHMS.map((alg) => (
                <tr key={alg.name} className="hover:bg-brand-light/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{alg.name}</div>
                    <div className="text-[11px] text-ink-muted">{alg.family}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-secondary">{alg.standard}</td>
                  <td className="px-4 py-3 text-ink-secondary max-w-xs">
                    <div className="text-ink font-medium">{alg.role}</div>
                    <div className="text-[11px] mt-0.5">{alg.details}</div>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{alg.quantumResistance}</td>
                  <td className="px-4 py-3">
                    <OriginBadge
                      origin={alg.status === "confirmed" ? "confirmed" : "planned"}
                      label={alg.status === "confirmed" ? "Confirmed (v1)" : "Planned Roadmap"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Public API Data Availability Transparency Matrix */}
      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-brand-border">
          <h2 className="text-sm font-semibold text-ink">QMS Security & PoUW Telemetry Transparency</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Exact mapping of what QubitForge verifies live versus what awaits future QMS APIs
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Metric / Event</th>
                <th className="px-4 py-2.5 text-left font-medium">Source</th>
                <th className="px-4 py-2.5 text-left font-medium">Status</th>
                <th className="px-4 py-2.5 text-left font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60">
              {QMS_DATA_AVAILABILITY.map((row) => (
                <tr key={row.field}>
                  <td className="px-4 py-2.5 font-medium text-ink">{row.field}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-ink-secondary">{row.source}</td>
                  <td className="px-4 py-2.5">
                    <OriginBadge
                      origin={row.status === "live" ? "live" : row.status === "planned" ? "planned" : "unavailable"}
                      label={
                        row.status === "live"
                          ? "Verified Live"
                          : row.status === "planned"
                            ? "Planned v2+"
                            : "Data unavailable"
                      }
                    />
                  </td>
                  <td className="px-4 py-2.5 text-ink-secondary">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
