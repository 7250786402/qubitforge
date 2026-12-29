"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Download,
  ExternalLink,
  FileBarChart2,
  FlaskConical,
  History,
  Search,
  Trash2,
} from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  OriginBadge,
  SectionHeader,
} from "@/components/ui/primitives";
import { useStore } from "@/components/providers/StoreProvider";
import { formatInteger, formatRelativeTime, shortenAddress } from "@/lib/qms/format";

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ActivityHistoryView() {
  const { store, deleteSimulation, toggleBookmark, deleteReport } = useStore();
  const [tab, setTab] = useState<"simulations" | "bookmarks" | "reports" | "activity">("simulations");
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();

  const filteredSimulations = store.simulations.filter(
    (s) => !q || s.title.toLowerCase().includes(q) || s.problemType.toLowerCase().includes(q)
  );
  const filteredBookmarks = store.bookmarks.filter(
    (b) => !q || String(b.height).includes(q) || b.miner.toLowerCase().includes(q) || b.hash.toLowerCase().includes(q)
  );
  const filteredReports = store.reports.filter(
    (r) => !q || r.title.toLowerCase().includes(q) || r.source.toLowerCase().includes(q)
  );
  const filteredActivities = store.activities.filter(
    (a) => !q || a.label.toLowerCase().includes(q) || a.action.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Activity & History"
        description="Persistent workspace for saved local simulations, bookmarked QMS blocks, research snapshots, and activity logs."
        badge={<OriginBadge origin="confirmed" label="Server-Persisted" />}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadJson(store, "qubitforge-workspace-backup.json")}
          >
            <Download className="h-3.5 w-3.5" /> Export Backup JSON
          </Button>
        }
      />

      {/* Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-brand-border pb-0">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: "simulations", label: `Simulations (${store.simulations.length})`, icon: FlaskConical },
              { id: "bookmarks", label: `Bookmarks (${store.bookmarks.length})`, icon: Bookmark },
              { id: "reports", label: `Reports (${store.reports.length})`, icon: FileBarChart2 },
              { id: "activity", label: `Activity Log (${store.activities.length})`, icon: History },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  active
                    ? "border-brand-deep text-brand-deep"
                    : "border-transparent text-ink-secondary hover:text-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="relative mb-2 md:mb-1.5 w-full md:w-64">
          <Search className="h-3.5 w-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter saved items…"
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-brand-border bg-white text-xs focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {tab === "simulations" && (
        filteredSimulations.length === 0 ? (
          <EmptyState
            title="No saved simulations yet"
            description="Run a portfolio, route, allocation, or scheduling simulation in the Work Simulator and save it to reopen anytime."
            action={
              <Link href="/simulator">
                <Button size="sm">Open Work Simulator</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSimulations.map((sim) => (
              <Card key={sim.id} className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{sim.title}</h3>
                      <div className="text-[11px] text-ink-muted capitalize mt-0.5">
                        {sim.problemType} · Seed {sim.seed} · {formatRelativeTime(sim.createdAt)}
                      </div>
                    </div>
                    <OriginBadge origin="simulation" label="Local Sim" />
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs pt-2 border-t border-brand-border/60">
                    {Object.entries(sim.resultSummary).map(([k, v]) => (
                      <div key={k} className="flex justify-between">
                        <span className="text-ink-secondary">{k}</span>
                        <span className="font-mono text-ink">{String(v)}</span>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-brand-border/60">
                  <Button variant="ghost" size="sm" onClick={() => downloadJson(sim, `sim-${sim.id.slice(0, 8)}.json`)}>
                    <Download className="h-3.5 w-3.5" /> Export
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => deleteSimulation(sim.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                  <Link href={`/simulator?load=${sim.id}`}>
                    <Button size="sm">
                      Reopen <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === "bookmarks" && (
        filteredBookmarks.length === 0 ? (
          <EmptyState
            title="No bookmarked QMS blocks yet"
            description="Bookmark any block in the PoUW Explorer to quickly revisit its parameters, difficulty, and reward withdrawals."
            action={
              <Link href="/explorer">
                <Button size="sm">Explore PoUW Blocks</Button>
              </Link>
            }
          />
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface-tint text-ink-secondary uppercase tracking-wider border-b border-brand-border">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Block</th>
                    <th className="px-4 py-3 text-left font-medium">Miner</th>
                    <th className="px-4 py-3 text-right font-medium">Difficulty</th>
                    <th className="px-4 py-3 text-left font-medium">Finality</th>
                    <th className="px-4 py-3 text-right font-medium">Saved</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border/60">
                  {filteredBookmarks.map((b) => (
                    <tr key={b.id} className="hover:bg-brand-light/40">
                      <td className="px-4 py-3 font-mono font-semibold">
                        <Link href={`/explorer/${b.height}`} className="text-brand-deep hover:underline">
                          #{formatInteger(b.height)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono">{shortenAddress(b.miner, 5)}</td>
                      <td className="px-4 py-3 text-right font-mono">{b.difficulty > 0 ? formatInteger(b.difficulty) : "—"}</td>
                      <td className="px-4 py-3 capitalize">{b.finality}</td>
                      <td className="px-4 py-3 text-right text-ink-muted">{formatRelativeTime(b.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            toggleBookmark({
                              height: b.height,
                              hash: b.hash,
                              miner: b.miner,
                              difficulty: b.difficulty,
                              finality: b.finality,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-600" /> Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      )}

      {tab === "reports" && (
        filteredReports.length === 0 ? (
          <EmptyState
            title="No saved research reports yet"
            description="Visit Network Research and click Save Snapshot to archive verified QMS network datasets."
            action={
              <Link href="/research">
                <Button size="sm">Open Network Research</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredReports.map((rep) => (
              <Card key={rep.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-ink">{rep.title}</h3>
                  <div className="text-xs text-ink-secondary mt-0.5">
                    {rep.source} · {rep.rows.length} rows · Saved {formatRelativeTime(rep.generatedAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => downloadJson(rep, `report-${rep.id.slice(0, 8)}.json`)}>
                    <Download className="h-3.5 w-3.5" /> JSON
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => deleteReport(rep.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === "activity" && (
        filteredActivities.length === 0 ? (
          <EmptyState
            title="No recorded activity yet"
            description="Actions such as saving simulations, bookmarking blocks, or writing research notes will appear here."
          />
        ) : (
          <Card className="divide-y divide-brand-border/60 p-0 overflow-hidden">
            {filteredActivities.map((ev) => (
              <div key={ev.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  {ev.targetHref ? (
                    <Link href={ev.targetHref} className="font-medium text-ink hover:text-brand-deep hover:underline">
                      {ev.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink">{ev.label}</span>
                  )}
                  <div className="text-[11px] text-ink-muted font-mono">{ev.action}</div>
                </div>
                <span className="text-[11px] text-ink-muted shrink-0">{formatRelativeTime(ev.createdAt)}</span>
              </div>
            ))}
          </Card>
        )
      )}
    </div>
  );
}
