"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  Button,
  Card,
  CopyButton,
  OriginBadge,
  SectionHeader,
} from "@/components/ui/primitives";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { useStore } from "@/components/providers/StoreProvider";
import { QMS_TESTNET } from "@/lib/qms/constants";
import { shortenAddress } from "@/lib/qms/format";
import type { QmsNetworkStatus } from "@/lib/qms/types";

interface DiagnosticsResponse {
  rpcOk: boolean;
  explorerOk: boolean;
  explorerLatencyMs: number | null;
  explorerError: string | null;
  status: QmsNetworkStatus | null;
  checkedAt: string;
}

export function SettingsView() {
  const { prefs, updatePrefs, resetPrefs, wsStatus, wallet, connectWallet, disconnectWallet, switchToQmsNetwork } =
    usePreferences();
  const { store, storageMode, clearAll } = useStore();

  const [diag, setDiag] = useState<DiagnosticsResponse | null>(null);
  const [testing, setTesting] = useState(false);
  const [rpcDraft, setRpcDraft] = useState(prefs.customRpcUrl);
  const [confirmClear, setConfirmClear] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const runDiagnostics = async () => {
    setTesting(true);
    try {
      const qs = new URLSearchParams({ flush: "1" });
      if (prefs.customRpcUrl) qs.set("rpc", prefs.customRpcUrl);
      const res = await fetch(`/api/qms/diagnostics?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as DiagnosticsResponse;
      setDiag(json);
    } finally {
      setTesting(false);
    }
  };

  const saveRpcOverride = () => {
    updatePrefs({ customRpcUrl: rpcDraft.trim() });
    setSavedNotice("RPC endpoint preference saved. Click Run Connection Test to verify.");
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleClearData = async () => {
    await clearAll();
    resetPrefs();
    setRpcDraft("");
    setConfirmClear(false);
    setSavedNotice("Saved records and local preferences cleared.");
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings"
        description="Connection diagnostics, verified QMS network parameters, auto-refresh controls, optional EVM wallet management, and saved data."
      />

      {savedNotice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {savedNotice}
        </div>
      )}

      {/* Diagnostics */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-deep" />
            <div>
              <h2 className="text-sm font-semibold text-ink">Connection Diagnostics</h2>
              <p className="text-xs text-ink-secondary">
                Flush cache and test live QMS JSON-RPC + QMSscan Blockscout v2 API
              </p>
            </div>
          </div>
          <Button size="sm" onClick={runDiagnostics} disabled={testing}>
            <RefreshCw className={`h-3.5 w-3.5 ${testing ? "animate-spin" : ""}`} />
            {testing ? "Testing…" : "Run Connection Test"}
          </Button>
        </div>

        {diag ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-surface-tint border border-brand-border p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">JSON-RPC Endpoint</span>
                <OriginBadge origin={diag.rpcOk ? "live" : "unavailable"} label={diag.rpcOk ? "Healthy" : "Failed"} />
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Latency</span>
                <span className="font-mono">{diag.status?.rpcLatencyMs ?? "—"} ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Chain ID</span>
                <span className="font-mono">{diag.status?.chainId ?? "—"} ({diag.status?.chainIdHex ?? "—"})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Client Version</span>
                <span className="font-mono">{diag.status?.clientVersion ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">safe === finalized</span>
                <span className="font-medium">{diag.status?.safeEqualsFinalized ? "Yes ✓" : "Check"}</span>
              </div>
            </div>

            <div className="rounded-xl bg-surface-tint border border-brand-border p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">QMSscan v2 Explorer API</span>
                <OriginBadge origin={diag.explorerOk ? "live" : "unavailable"} label={diag.explorerOk ? "Healthy" : "Failed"} />
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Latency</span>
                <span className="font-mono">{diag.explorerLatencyMs ?? "—"} ms</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Backend Version</span>
                <span className="font-mono">{diag.status?.explorerBackendVersion ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">WebSocket Stream</span>
                <span className="font-medium capitalize">{wsStatus}</span>
              </div>
              {diag.explorerError && (
                <div className="text-red-600 text-[11px]">{diag.explorerError}</div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-secondary">
            Click &quot;Run Connection Test&quot; to measure real-time latency and verify QMS endpoints.
          </p>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Preferences */}
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold text-ink">Live Data Preferences</h2>
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-ink">Overview Auto-Refresh Interval</span>
              <select
                value={prefs.refreshIntervalSec}
                onChange={(e) =>
                  updatePrefs({ refreshIntervalSec: Number(e.target.value) as 0 | 15 | 30 | 60 })
                }
                className="w-full h-9 rounded-lg border border-brand-border bg-white px-3 focus:border-brand focus:outline-none"
              >
                <option value={0}>Off (manual refresh only)</option>
                <option value={15}>Every 15 seconds</option>
                <option value={30}>Every 30 seconds (default)</option>
                <option value={60}>Every 60 seconds</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-3 rounded-lg border border-brand-border p-3 cursor-pointer">
              <div>
                <div className="font-medium text-ink">
                  WebSocket{" "}
                  <code className="font-mono text-[11px] bg-brand-light border border-brand-border/80 rounded px-1 py-0.5 text-brand-deep">
                    newHeads
                  </code>{" "}
                  Subscription
                </div>
                <div className="text-[11px] text-ink-secondary">
                  Automatically reconnects with backoff and falls back to HTTP polling if blocked.
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.enableWebSocket}
                onChange={(e) => updatePrefs({ enableWebSocket: e.target.checked })}
                className="h-4 w-4 accent-brand"
              />
            </label>

            <div className="space-y-1.5 pt-2 border-t border-brand-border/60">
              <label htmlFor="rpc-override" className="font-medium text-ink block">
                Optional Custom RPC Override (leave blank for official endpoint)
              </label>
              <div className="flex gap-2">
                <input
                  id="rpc-override"
                  type="url"
                  value={rpcDraft}
                  onChange={(e) => setRpcDraft(e.target.value)}
                  placeholder={QMS_TESTNET.rpcUrl}
                  className="flex-1 h-9 rounded-lg border border-brand-border bg-white px-3 font-mono text-xs focus:border-brand focus:outline-none"
                />
                <Button variant="secondary" size="sm" onClick={saveRpcOverride}>
                  Save
                </Button>
              </div>
              <p className="text-[11px] text-ink-muted">
                Server allowlists verified QMS / dRPC HTTPS endpoints and localhost nodes for security.
              </p>
            </div>
          </div>
        </Card>

        {/* Official Verified Network Config */}
        <Card tinted className="space-y-3">
          <h2 className="text-sm font-semibold text-ink">Official QMS Testnet Parameters</h2>
          <dl className="divide-y divide-brand-border/60 text-xs">
            {[
              { label: "Network Name", value: QMS_TESTNET.networkName },
              { label: "Chain ID", value: `${QMS_TESTNET.chainId} (${QMS_TESTNET.chainIdHex})` },
              { label: "JSON-RPC (HTTPS)", value: QMS_TESTNET.rpcUrl },
              { label: "WebSocket", value: QMS_TESTNET.wsUrl },
              { label: "Currency", value: QMS_TESTNET.currencySymbol },
              { label: "Supported Namespaces", value: QMS_TESTNET.supportedNamespaces.join(", ") },
              { label: "Unavailable Namespaces", value: QMS_TESTNET.unsupportedNamespaces.join(", ") },
            ].map((row) => (
              <div key={row.label} className="py-2 flex items-center justify-between gap-2">
                <dt className="text-ink-secondary">{row.label}</dt>
                <dd className="font-mono text-ink flex items-center gap-1 min-w-0">
                  <span className="truncate">{row.value}</span>
                  <CopyButton text={row.value} label="Copy" />
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-3 pt-2 text-xs">
            <a href={QMS_TESTNET.docsUrl} target="_blank" rel="noopener noreferrer" className="text-brand-deep hover:underline inline-flex items-center gap-1">
              Docs <ExternalLink className="h-3 w-3" />
            </a>
            <a href={QMS_TESTNET.faucetUrl} target="_blank" rel="noopener noreferrer" className="text-brand-deep hover:underline inline-flex items-center gap-1">
              Faucet <ExternalLink className="h-3 w-3" />
            </a>
            <a href={QMS_TESTNET.statusUrl} target="_blank" rel="noopener noreferrer" className="text-brand-deep hover:underline inline-flex items-center gap-1">
              Status Page <ExternalLink className="h-3 w-3" />
            </a>
            <a href={QMS_TESTNET.nodeRepoUrl} target="_blank" rel="noopener noreferrer" className="text-brand-deep hover:underline inline-flex items-center gap-1">
              Node Repo <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </Card>
      </div>

      {/* Optional Wallet + Storage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-brand-deep" />
            <h2 className="text-sm font-semibold text-ink">EVM Wallet Connection (Optional)</h2>
          </div>
          {wallet.connected && wallet.address ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg bg-brand-light border border-brand-border p-3 space-y-1">
                <div className="font-mono text-ink">Connected: {shortenAddress(wallet.address, 6)}</div>
                <div className="text-ink-secondary">
                  Chain ID: {wallet.chainId ?? "Unknown"} {wallet.isWrongNetwork ? "(Mismatch — switch recommended)" : "(Matches QMS Testnet)"}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {wallet.isWrongNetwork && (
                  <Button size="sm" onClick={switchToQmsNetwork}>Switch to QMS Testnet</Button>
                )}
                <Button variant="secondary" size="sm" onClick={disconnectWallet}>Disconnect</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs text-ink-secondary">
              <p>
                Connecting a wallet is optional and strictly read-only. QubitForge never requests private keys or submits transactions automatically.
              </p>
              <Button size="sm" onClick={connectWallet} disabled={wallet.connecting}>
                {wallet.connecting ? "Connecting…" : "Connect EVM Wallet"}
              </Button>
            </div>
          )}
          {wallet.error && <p className="text-xs text-red-600">{wallet.error}</p>}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Persistent Data Summary</h2>
            <OriginBadge
              origin={storageMode === "server" ? "live" : "simulation"}
              label={storageMode === "server" ? "Server JSON Store" : "Browser localStorage"}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-surface-tint border border-brand-border p-2.5 flex justify-between">
              <span className="text-ink-secondary">Simulations</span>
              <span className="font-mono font-semibold">{store.simulations.length}</span>
            </div>
            <div className="rounded-lg bg-surface-tint border border-brand-border p-2.5 flex justify-between">
              <span className="text-ink-secondary">Bookmarks</span>
              <span className="font-mono font-semibold">{store.bookmarks.length}</span>
            </div>
            <div className="rounded-lg bg-surface-tint border border-brand-border p-2.5 flex justify-between">
              <span className="text-ink-secondary">Research Notes</span>
              <span className="font-mono font-semibold">{store.notes.length}</span>
            </div>
            <div className="rounded-lg bg-surface-tint border border-brand-border p-2.5 flex justify-between">
              <span className="text-ink-secondary">Reports</span>
              <span className="font-mono font-semibold">{store.reports.length}</span>
            </div>
          </div>

          {!confirmClear ? (
            <Button variant="danger" size="sm" onClick={() => setConfirmClear(true)}>
              <Trash2 className="h-3.5 w-3.5" /> Clear Saved Data & Preferences
            </Button>
          ) : (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2 text-xs text-red-800">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4" /> Confirm permanent deletion?
              </div>
              <p>This deletes all saved simulations, bookmarks, research notes, and reports.</p>
              <div className="flex gap-2">
                <Button variant="danger" size="sm" onClick={handleClearData}>Yes, Clear All</Button>
                <Button variant="secondary" size="sm" onClick={() => setConfirmClear(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
