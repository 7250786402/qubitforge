"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { QMS_TESTNET } from "@/lib/qms/constants";

export interface QubitForgePreferences {
  refreshIntervalSec: 0 | 15 | 30 | 60;
  enableWebSocket: boolean;
  customRpcUrl: string;
  sidebarCollapsed: boolean;
}

const DEFAULT_PREFS: QubitForgePreferences = {
  refreshIntervalSec: 30,
  enableWebSocket: true,
  customRpcUrl: "",
  sidebarCollapsed: false,
};

const STORAGE_KEY = "qubitforge:preferences:v1";

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

interface WalletState {
  available: boolean;
  connected: boolean;
  address: string | null;
  chainId: number | null;
  isWrongNetwork: boolean;
  connecting: boolean;
  error: string | null;
}

interface PreferencesContextValue {
  prefs: QubitForgePreferences;
  updatePrefs: (patch: Partial<QubitForgePreferences>) => void;
  resetPrefs: () => void;
  wsStatus: "disabled" | "connecting" | "connected" | "fallback";
  wsLatestBlock: number | null;
  wallet: WalletState;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  switchToQmsNetwork: () => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function getEthereum(): EthereumProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { ethereum?: EthereumProvider };
  return w.ethereum ?? null;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<QubitForgePreferences>(DEFAULT_PREFS);
  const [wsStatus, setWsStatus] = useState<PreferencesContextValue["wsStatus"]>("disabled");
  const [wsLatestBlock, setWsLatestBlock] = useState<number | null>(null);
  const [wallet, setWallet] = useState<WalletState>({
    available: false,
    connected: false,
    address: null,
    chainId: null,
    isWrongNetwork: false,
    connecting: false,
    error: null,
  });

  // Hydrate saved preferences from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<QubitForgePreferences>;
        setPrefs((prev) => ({
          refreshIntervalSec:
            parsed.refreshIntervalSec === 0 ||
            parsed.refreshIntervalSec === 15 ||
            parsed.refreshIntervalSec === 30 ||
            parsed.refreshIntervalSec === 60
              ? parsed.refreshIntervalSec
              : prev.refreshIntervalSec,
          enableWebSocket:
            typeof parsed.enableWebSocket === "boolean"
              ? parsed.enableWebSocket
              : prev.enableWebSocket,
          customRpcUrl: typeof parsed.customRpcUrl === "string" ? parsed.customRpcUrl : "",
          sidebarCollapsed:
            typeof parsed.sidebarCollapsed === "boolean"
              ? parsed.sidebarCollapsed
              : prev.sidebarCollapsed,
        }));
      }
    } catch {
      // ignore storage failures
    }
  }, []);

  const updatePrefs = useCallback((patch: Partial<QubitForgePreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Optional WebSocket subscription for live newHeads with exponential backoff reconnect
  const retryRef = useRef(0);
  useEffect(() => {
    if (!prefs.enableWebSocket) {
      setWsStatus("disabled");
      return;
    }

    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (!active || typeof WebSocket === "undefined") return;
      setWsStatus("connecting");
      try {
        ws = new WebSocket(QMS_TESTNET.wsUrl);
        ws.onopen = () => {
          if (!active) return;
          retryRef.current = 0;
          setWsStatus("connected");
          ws?.send(
            JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method: "eth_subscribe",
              params: ["newHeads"],
            })
          );
        };
        ws.onmessage = (event) => {
          if (!active) return;
          try {
            const msg = JSON.parse(String(event.data)) as {
              params?: { result?: { number?: string } };
            };
            const hexNum = msg.params?.result?.number;
            if (hexNum) {
              const num = Number.parseInt(hexNum, 16);
              if (Number.isFinite(num)) setWsLatestBlock(num);
            }
          } catch {
            // ignore malformed WS frames
          }
        };
        ws.onerror = () => {
          if (!active) return;
          setWsStatus("fallback");
        };
        ws.onclose = () => {
          if (!active) return;
          setWsStatus("fallback");
          const attempt = Math.min(retryRef.current++, 5);
          const delay = Math.min(30000, 2000 * Math.pow(2, attempt));
          reconnectTimer = setTimeout(connect, delay);
        };
      } catch {
        setWsStatus("fallback");
      }
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [prefs.enableWebSocket]);

  // Detect optional injected EVM wallet (never requests accounts automatically)
  useEffect(() => {
    const eth = getEthereum();
    if (!eth) return;
    setWallet((prev) => ({ ...prev, available: true }));

    const handleAccounts = (accounts: unknown) => {
      const list = Array.isArray(accounts) ? accounts : [];
      if (list.length === 0) {
        setWallet((prev) => ({
          ...prev,
          connected: false,
          address: null,
          isWrongNetwork: false,
        }));
      } else {
        setWallet((prev) => ({
          ...prev,
          connected: true,
          address: String(list[0]),
          error: null,
        }));
      }
    };

    const handleChain = (chainHex: unknown) => {
      const parsed = typeof chainHex === "string" ? Number.parseInt(chainHex, 16) : null;
      setWallet((prev) => ({
        ...prev,
        chainId: parsed,
        isWrongNetwork: parsed !== null && parsed !== QMS_TESTNET.chainId,
      }));
    };

    eth.on?.("accountsChanged", handleAccounts);
    eth.on?.("chainChanged", handleChain);

    return () => {
      eth.removeListener?.("accountsChanged", handleAccounts);
      eth.removeListener?.("chainChanged", handleChain);
    };
  }, []);

  const connectWallet = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) {
      setWallet((prev) => ({
        ...prev,
        available: false,
        error: "No compatible EVM wallet detected (e.g. MetaMask, Rabby).",
      }));
      return;
    }

    setWallet((prev) => ({ ...prev, connecting: true, error: null }));
    try {
      const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
      const chainHex = (await eth.request({ method: "eth_chainId" })) as string;
      const chainId = Number.parseInt(chainHex, 16);
      const addr = accounts?.[0] ?? null;
      setWallet({
        available: true,
        connected: Boolean(addr),
        address: addr,
        chainId: Number.isFinite(chainId) ? chainId : null,
        isWrongNetwork: Number.isFinite(chainId) && chainId !== QMS_TESTNET.chainId,
        connecting: false,
        error: null,
      });
    } catch (err) {
      const code = (err as { code?: number })?.code;
      setWallet((prev) => ({
        ...prev,
        connecting: false,
        error:
          code === 4001
            ? "Connection request was rejected in your wallet."
            : err instanceof Error
              ? err.message
              : "Failed to connect wallet.",
      }));
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    setWallet((prev) => ({
      ...prev,
      connected: false,
      address: null,
      chainId: null,
      isWrongNetwork: false,
      error: null,
    }));
  }, []);

  const switchToQmsNetwork = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) return;
    setWallet((prev) => ({ ...prev, error: null }));
    try {
      await eth.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: QMS_TESTNET.chainIdHex }],
      });
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code === 4902) {
        try {
          await eth.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: QMS_TESTNET.chainIdHex,
                chainName: QMS_TESTNET.networkName,
                nativeCurrency: {
                  name: "QMS",
                  symbol: QMS_TESTNET.currencySymbol,
                  decimals: QMS_TESTNET.currencyDecimals,
                },
                rpcUrls: [QMS_TESTNET.rpcUrl],
                blockExplorerUrls: [QMS_TESTNET.explorerUrl],
              },
            ],
          });
        } catch (addErr) {
          const addCode = (addErr as { code?: number })?.code;
          setWallet((prev) => ({
            ...prev,
            error:
              addCode === 4001
                ? "Adding QMS Testnet was rejected in your wallet."
                : "Could not add QMS Testnet to your wallet.",
          }));
        }
      } else if (code === 4001) {
        setWallet((prev) => ({
          ...prev,
          error: "Network switch was rejected in your wallet.",
        }));
      } else {
        setWallet((prev) => ({
          ...prev,
          error: "Failed to switch network.",
        }));
      }
    }
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        updatePrefs,
        resetPrefs,
        wsStatus,
        wsLatestBlock,
        wallet,
        connectWallet,
        disconnectWallet,
        switchToQmsNetwork,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used within PreferencesProvider");
  return ctx;
}
