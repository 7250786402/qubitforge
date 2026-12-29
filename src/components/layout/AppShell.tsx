"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  Cpu,
  ShieldCheck,
  Sliders,
  BookOpen,
  History,
  Settings,
  Menu,
  X,
  Search,
  Wallet,
  ExternalLink,
  AlertTriangle,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn, Button } from "@/components/ui/primitives";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { QMS_TESTNET } from "@/lib/qms/constants";
import { isValidEvmAddress, isValidTxOrBlockHash, shortenAddress } from "@/lib/qms/format";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/explorer", label: "PoUW Explorer", icon: Compass },
  { href: "/solvers", label: "Solver Intelligence", icon: Cpu },
  { href: "/security", label: "Quantum Security Lab", icon: ShieldCheck },
  { href: "/simulator", label: "Work Simulator", icon: Sliders },
  { href: "/research", label: "Network Research", icon: BookOpen },
  { href: "/history", label: "Activity & History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const MOBILE_TABS = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  NAV_ITEMS[2],
  NAV_ITEMS[4],
  NAV_ITEMS[6],
] as const;

function QubitForgeLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-8 w-8 rounded-lg bg-brand-deep flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.1">
          <rect x="4" y="4" width="6" height="6" rx="1.5" />
          <rect x="14" y="4" width="6" height="6" rx="1.5" />
          <rect x="4" y="14" width="6" height="6" rx="1.5" />
          <path d="M14 17h6M17 14v6" strokeLinecap="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-tight min-w-0">
          <div className="text-[14.5px] font-semibold tracking-tight text-ink">QubitForge</div>
          <div className="text-[10.5px] font-mono text-ink-muted">
            QMS PoUW Terminal
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { prefs, updatePrefs, wsStatus, wsLatestBlock, wallet, connectWallet, disconnectWallet, switchToQmsNetwork } =
    usePreferences();
  const collapsed = prefs.sidebarCollapsed;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const paletteInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
        setWalletModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      setTimeout(() => paletteInputRef.current?.focus(), 20);
    } else {
      setPaletteQuery("");
    }
  }, [paletteOpen]);

  const navigateFromQuery = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    if (/^\d+$/.test(q) || isValidTxOrBlockHash(q)) {
      router.push(`/explorer/${encodeURIComponent(q)}`);
    } else if (isValidEvmAddress(q)) {
      router.push(`/solvers?address=${encodeURIComponent(q)}`);
    } else {
      router.push(`/explorer?q=${encodeURIComponent(q)}`);
    }
  };

  const filteredNavItems = NAV_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(paletteQuery.trim().toLowerCase())
  );

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchValue.trim()) return;
    navigateFromQuery(searchValue);
    setSearchValue("");
  };

  const navContent = (onNavigate?: () => void, isCollapsed = false) => (
    <nav className={cn("flex flex-col gap-4 py-4", isCollapsed ? "px-2" : "px-3")} aria-label="Main Navigation">
      {[
        { label: "Explore", items: NAV_ITEMS.slice(0, 3) },
        { label: "Lab & Research", items: NAV_ITEMS.slice(3, 6) },
        { label: "Workspace", items: NAV_ITEMS.slice(6, 8) },
      ].map((group) => (
        <div key={group.label} className="space-y-1">
          {!isCollapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              {group.label}
            </div>
          )}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  "relative group flex items-center rounded-lg py-2 text-[13px] font-medium transition-colors",
                  isCollapsed ? "justify-center px-2" : "gap-2.5 px-3",
                  active
                    ? "bg-brand-light text-brand-deep border border-brand-border/80"
                    : "text-ink-secondary hover:text-ink hover:bg-surface-tint border border-transparent"
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-deep"
                  />
                )}
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active ? "text-brand-deep" : "text-ink-muted group-hover:text-brand-deep"
                  )}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-surface-canvas text-ink flex">
      {/* Desktop Sidebar (collapsible) */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-brand-border z-30 transition-[width] duration-150",
          collapsed ? "lg:w-[68px]" : "lg:w-60"
        )}
      >
        <div
          className={cn(
            "h-14 flex items-center border-b border-brand-border",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          <Link href="/" className="focus:outline-none">
            <QubitForgeLogo collapsed={collapsed} />
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => updatePrefs({ sidebarCollapsed: true })}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-tint"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">{navContent(undefined, collapsed)}</div>

        {/* Network summary footer in sidebar */}
        <div className={cn("border-t border-brand-border space-y-2", collapsed ? "p-2" : "p-3.5")}>
          {collapsed ? (
            <button
              type="button"
              onClick={() => updatePrefs({ sidebarCollapsed: false })}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-tint flex justify-center"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <>
              <div className="rounded-lg bg-surface-canvas border border-brand-border p-2.5 text-[11.5px] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{QMS_TESTNET.networkName}</span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        wsStatus === "connected" ? "bg-emerald-500" : "bg-amber-500"
                      )}
                    />
                    {wsStatus === "connected" ? "WS" : "HTTP"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-ink-secondary">
                  <span>Chain ID</span>
                  <span className="font-mono text-ink">{QMS_TESTNET.chainId}</span>
                </div>
                <div className="flex items-center justify-between text-ink-secondary">
                  <span>Release</span>
                  <span className="font-mono text-brand-deep">{QMS_TESTNET.releaseVersion}</span>
                </div>
                {wsLatestBlock !== null && (
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>WS Head</span>
                    <span className="font-mono text-ink tabular-nums">
                      #{wsLatestBlock.toLocaleString("en-US")}
                    </span>
                  </div>
                )}
              </div>

              <a
                href={QMS_TESTNET.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-lg px-2 py-1 text-[11.5px] text-ink-secondary hover:text-brand-deep hover:bg-brand-light/70 transition-colors"
              >
                <span>QMS Docs</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-surface-tint border-r border-brand-border flex flex-col z-10 shadow-elevated">
            <div className="h-16 flex items-center justify-between px-4 border-b border-brand-border">
              <QubitForgeLogo />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-ink-secondary hover:bg-brand-soft"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent(() => setMobileMenuOpen(false))}</div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[padding] duration-150",
          collapsed ? "lg:pl-[68px]" : "lg:pl-60"
        )}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-md border-b border-brand-border px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-ink-secondary hover:bg-brand-light"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted pointer-events-none" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search block height, hash, or miner address…"
                className="w-full h-9 pl-9 pr-14 rounded-lg bg-surface-canvas border border-brand-border text-[13px] text-ink placeholder:text-ink-muted focus:bg-white focus:border-brand focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                title="Open quick jump palette (Ctrl+K)"
                className="hidden sm:inline-flex items-center gap-0.5 absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-brand-border bg-white px-1.5 py-0.5 text-[10px] font-mono text-ink-muted hover:text-brand-deep hover:border-brand/50"
              >
                Ctrl K
              </button>
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/settings"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-brand-light border border-brand-border px-3 py-1.5 text-xs font-medium text-ink hover:border-brand/50 transition-colors"
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  wsStatus === "connected" ? "bg-emerald-500" : "bg-brand"
                )}
              />
              QMS Testnet · {QMS_TESTNET.chainId}
            </Link>

            <button
              type="button"
              onClick={() => setWalletModalOpen(true)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors",
                wallet.connected && wallet.isWrongNetwork
                  ? "bg-amber-50 border-amber-300 text-amber-800"
                  : wallet.connected
                    ? "bg-brand-soft border-brand-border text-brand-deep"
                    : "bg-white border-brand-border text-ink hover:bg-brand-light"
              )}
            >
              {wallet.connected && wallet.isWrongNetwork ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <Wallet className="h-3.5 w-3.5" />
              )}
              <span className="hidden xs:inline">
                {wallet.connected && wallet.address
                  ? shortenAddress(wallet.address, 4)
                  : "Wallet"}
              </span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-t border-brand-border grid grid-cols-5 px-1"
      >
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-medium transition-colors",
                active ? "text-brand-deep" : "text-ink-secondary"
              )}
            >
              <Icon className={cn("h-4 w-4", active && "text-brand-deep")} />
              <span className="truncate max-w-full px-1">
                {item.label === "PoUW Explorer"
                  ? "Explorer"
                  : item.label === "Solver Intelligence"
                    ? "Solvers"
                    : item.label === "Work Simulator"
                      ? "Simulator"
                      : item.label === "Activity & History"
                        ? "History"
                        : item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] p-4 bg-ink/30 backdrop-blur-[1px]"
          onClick={() => setPaletteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation command palette"
        >
          <div
            className="qf-card w-full max-w-lg shadow-elevated overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (filteredNavItems.length > 0 && !/^\d+$/.test(paletteQuery.trim()) && !paletteQuery.trim().startsWith("0x")) {
                  router.push(filteredNavItems[0].href);
                } else {
                  navigateFromQuery(paletteQuery);
                }
                setPaletteOpen(false);
              }}
              className="flex items-center gap-2 px-4 py-3 border-b border-brand-border bg-surface-tint"
            >
              <Search className="h-4 w-4 text-brand-deep shrink-0" />
              <input
                ref={paletteInputRef}
                type="text"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Jump to page, block height, 0x hash, or miner address…"
                className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="rounded border border-brand-border bg-white px-1.5 py-0.5 text-[10px] font-mono text-ink-muted hover:text-ink"
              >
                ESC
              </button>
            </form>
            <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
              {paletteQuery.trim() && (/^\d+$/.test(paletteQuery.trim()) || isValidTxOrBlockHash(paletteQuery.trim())) && (
                <button
                  type="button"
                  onClick={() => {
                    navigateFromQuery(paletteQuery);
                    setPaletteOpen(false);
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-brand-deep bg-brand-light hover:bg-brand-soft"
                >
                  <span>Inspect QMS Block: {paletteQuery.trim()}</span>
                  <span className="font-mono text-[10px]">Enter ↵</span>
                </button>
              )}
              {paletteQuery.trim() && isValidEvmAddress(paletteQuery.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    navigateFromQuery(paletteQuery);
                    setPaletteOpen(false);
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-brand-deep bg-brand-light hover:bg-brand-soft"
                >
                  <span>Inspect Miner Address: {shortenAddress(paletteQuery.trim(), 6)}</span>
                  <span className="font-mono text-[10px]">Enter ↵</span>
                </button>
              )}
              <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Navigation
              </div>
              {filteredNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      router.push(item.href);
                      setPaletteOpen(false);
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-ink hover:bg-brand-light hover:text-brand-deep transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 text-ink-muted" />
                      {item.label}
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted">{item.href}</span>
                  </button>
                );
              })}
              {filteredNavItems.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-ink-secondary">
                  Press Enter to search <span className="font-mono">{paletteQuery}</span> in PoUW Explorer.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Optional EVM Wallet Modal */}
      {walletModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/30 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
        >
          <div className="qf-card w-full max-w-md p-5 shadow-elevated space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="wallet-modal-title" className="text-base font-semibold text-ink">
                  Optional EVM Wallet
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  All public exploration and simulations work without connecting a wallet.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close wallet dialog"
                onClick={() => setWalletModalOpen(false)}
                className="p-1.5 rounded-lg text-ink-secondary hover:bg-brand-light"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {wallet.connected && wallet.address ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-brand-light border border-brand-border p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Address</span>
                    <span className="font-mono text-ink">{shortenAddress(wallet.address, 6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Detected Chain ID</span>
                    <span className="font-mono text-ink">{wallet.chainId ?? "Unknown"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Network Check</span>
                    <span
                      className={
                        wallet.isWrongNetwork
                          ? "text-amber-700 font-medium"
                          : "text-emerald-700 font-medium"
                      }
                    >
                      {wallet.isWrongNetwork
                        ? `Wrong network (expected ${QMS_TESTNET.chainId})`
                        : "QMS Testnet ✓"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 justify-end">
                  {wallet.isWrongNetwork && (
                    <Button size="sm" onClick={switchToQmsNetwork}>
                      Switch to QMS Testnet
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={disconnectWallet}>
                    Disconnect
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-surface-tint border border-brand-border p-3 text-xs text-ink-secondary space-y-1">
                  <div>• Requests read-only account address only.</div>
                  <div>• Never stores private keys or sends automatic transactions.</div>
                  <div>• Target network: {QMS_TESTNET.networkName} ({QMS_TESTNET.chainId}).</div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setWalletModalOpen(false)}>
                    Close
                  </Button>
                  <Button size="sm" onClick={connectWallet} disabled={wallet.connecting}>
                    <Wallet className="h-3.5 w-3.5" />
                    {wallet.connecting ? "Connecting…" : "Connect EVM Wallet"}
                  </Button>
                </div>
              </div>
            )}

            {wallet.error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {wallet.error}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
