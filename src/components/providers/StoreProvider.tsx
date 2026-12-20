"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  ActivityEvent,
  BookmarkedBlock,
  QubitForgeStore,
  ResearchNote,
  SavedReport,
  SavedSimulation,
  SimulationType,
} from "@/lib/store/types";

interface StoreContextValue {
  store: QubitForgeStore;
  loading: boolean;
  error: string | null;
  storageMode: "server" | "local_fallback";
  refreshStore: () => Promise<void>;
  saveSimulation: (input: {
    title: string;
    problemType: SimulationType;
    seed: number;
    parameters: Record<string, unknown>;
    resultSummary: Record<string, number | string | boolean>;
    resultPayload: Record<string, unknown>;
  }) => Promise<SavedSimulation>;
  deleteSimulation: (id: string) => Promise<void>;
  toggleBookmark: (block: {
    height: number;
    hash: string;
    miner: string;
    difficulty: number;
    finality: string;
    note?: string;
  }) => Promise<boolean>;
  isBookmarked: (height: number) => boolean;
  createNote: (input: { title: string; content: string; tags: string[] }) => Promise<ResearchNote>;
  updateNote: (input: { id: string; title?: string; content?: string; tags?: string[] }) => Promise<ResearchNote>;
  deleteNote: (id: string) => Promise<void>;
  saveReport: (input: {
    title: string;
    reportType: SavedReport["reportType"];
    source: string;
    metrics: Record<string, number | string | null>;
    rows: Array<Record<string, number | string | null>>;
  }) => Promise<SavedReport>;
  deleteReport: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

const LOCAL_STORE_KEY = "qubitforge:store-fallback:v1";

const EMPTY_STORE: QubitForgeStore = {
  version: 1,
  simulations: [],
  bookmarks: [],
  notes: [],
  reports: [],
  activities: [],
};

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readLocalStore(): QubitForgeStore {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) return EMPTY_STORE;
    const parsed = JSON.parse(raw) as Partial<QubitForgeStore>;
    return {
      version: 1,
      simulations: Array.isArray(parsed.simulations) ? parsed.simulations : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    return EMPTY_STORE;
  }
}

function writeLocalStore(next: QubitForgeStore): void {
  try {
    window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function pushActivity(
  store: QubitForgeStore,
  action: ActivityEvent["action"],
  label: string,
  targetHref?: string
): QubitForgeStore {
  return {
    ...store,
    activities: [
      { id: makeId(), action, label, targetHref, createdAt: new Date().toISOString() },
      ...store.activities,
    ].slice(0, 200),
  };
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<QubitForgeStore>(EMPTY_STORE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<"server" | "local_fallback">("server");

  const persistLocal = useCallback((updater: (prev: QubitForgeStore) => QubitForgeStore) => {
    setStorageMode("local_fallback");
    setStore((prev) => {
      const next = updater(prev);
      writeLocalStore(next);
      return next;
    });
  }, []);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch("/api/store", { cache: "no-store" });
      if (!res.ok) throw new Error(`Failed to load saved store (${res.status})`);
      const data = (await res.json()) as QubitForgeStore;
      setStore(data);
      setStorageMode("server");
      setError(null);
    } catch {
      const local = readLocalStore();
      setStore(local);
      setStorageMode("local_fallback");
      setError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  const saveSimulation: StoreContextValue["saveSimulation"] = useCallback(
    async (input) => {
      if (storageMode === "server") {
        try {
          const res = await fetch("/api/store/simulations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          });
          if (res.ok) {
            const saved = (await res.json()) as SavedSimulation;
            await refreshStore();
            return saved;
          }
        } catch {
          // fall through to localStorage
        }
      }
      const saved: SavedSimulation = {
        id: makeId(),
        ...input,
        origin: "local_simulation",
        createdAt: new Date().toISOString(),
      };
      persistLocal((prev) =>
        pushActivity(
          { ...prev, simulations: [saved, ...prev.simulations].slice(0, 100) },
          "simulation_saved",
          `Saved ${saved.problemType} simulation: ${saved.title}`,
          `/simulator?load=${saved.id}`
        )
      );
      return saved;
    },
    [storageMode, refreshStore, persistLocal]
  );

  const deleteSimulation = useCallback(
    async (id: string) => {
      if (storageMode === "server") {
        try {
          const res = await fetch(`/api/store/simulations?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
          if (res.ok) {
            await refreshStore();
            return;
          }
        } catch {
          // fall through to localStorage
        }
      }
      persistLocal((prev) => {
        const target = prev.simulations.find((s) => s.id === id);
        return pushActivity(
          { ...prev, simulations: prev.simulations.filter((s) => s.id !== id) },
          "simulation_deleted",
          `Deleted simulation: ${target?.title ?? id}`
        );
      });
    },
    [storageMode, refreshStore, persistLocal]
  );

  const isBookmarked = useCallback(
    (height: number) => store.bookmarks.some((b) => b.height === height),
    [store.bookmarks]
  );

  const toggleBookmark: StoreContextValue["toggleBookmark"] = useCallback(
    async (block) => {
      const exists = store.bookmarks.some((b: BookmarkedBlock) => b.height === block.height);
      if (storageMode === "server") {
        try {
          const res = exists
            ? await fetch(`/api/store/bookmarks?height=${block.height}`, { method: "DELETE" })
            : await fetch("/api/store/bookmarks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...block, note: block.note ?? "" }),
              });
          if (res.ok) {
            await refreshStore();
            return !exists;
          }
        } catch {
          // fall through to localStorage
        }
      }
      if (exists) {
        persistLocal((prev) =>
          pushActivity(
            { ...prev, bookmarks: prev.bookmarks.filter((b) => b.height !== block.height) },
            "bookmark_removed",
            `Removed bookmark for block #${block.height.toLocaleString("en-US")}`
          )
        );
        return false;
      }
      const entry: BookmarkedBlock = {
        id: makeId(),
        ...block,
        note: block.note ?? "",
        createdAt: new Date().toISOString(),
      };
      persistLocal((prev) =>
        pushActivity(
          { ...prev, bookmarks: [entry, ...prev.bookmarks].slice(0, 200) },
          "block_bookmarked",
          `Bookmarked QMS block #${entry.height.toLocaleString("en-US")}`,
          `/explorer/${entry.height}`
        )
      );
      return true;
    },
    [store.bookmarks, storageMode, refreshStore, persistLocal]
  );

  const createNote: StoreContextValue["createNote"] = useCallback(
    async (input) => {
      if (storageMode === "server") {
        try {
          const res = await fetch("/api/store/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          });
          if (res.ok) {
            const created = (await res.json()) as ResearchNote;
            await refreshStore();
            return created;
          }
        } catch {
          // fall through to localStorage
        }
      }
      const now = new Date().toISOString();
      const created: ResearchNote = { id: makeId(), ...input, createdAt: now, updatedAt: now };
      persistLocal((prev) =>
        pushActivity(
          { ...prev, notes: [created, ...prev.notes] },
          "note_created",
          `Created research note: ${created.title}`,
          "/research"
        )
      );
      return created;
    },
    [storageMode, refreshStore, persistLocal]
  );

  const updateNote: StoreContextValue["updateNote"] = useCallback(
    async (input) => {
      if (storageMode === "server") {
        try {
          const res = await fetch("/api/store/notes", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          });
          if (res.ok) {
            const updated = (await res.json()) as ResearchNote;
            await refreshStore();
            return updated;
          }
        } catch {
          // fall through to localStorage
        }
      }
      let result!: ResearchNote;
      persistLocal((prev) => {
        const notes = prev.notes.map((n) => {
          if (n.id !== input.id) return n;
          result = {
            ...n,
            title: input.title ?? n.title,
            content: input.content ?? n.content,
            tags: input.tags ?? n.tags,
            updatedAt: new Date().toISOString(),
          };
          return result;
        });
        return pushActivity(
          { ...prev, notes },
          "note_updated",
          `Updated research note: ${result?.title ?? input.id}`,
          "/research"
        );
      });
      return result;
    },
    [storageMode, refreshStore, persistLocal]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      if (storageMode === "server") {
        try {
          const res = await fetch(`/api/store/notes?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
          if (res.ok) {
            await refreshStore();
            return;
          }
        } catch {
          // fall through to localStorage
        }
      }
      persistLocal((prev) => {
        const target = prev.notes.find((n) => n.id === id);
        return pushActivity(
          { ...prev, notes: prev.notes.filter((n) => n.id !== id) },
          "note_deleted",
          `Deleted research note: ${target?.title ?? id}`
        );
      });
    },
    [storageMode, refreshStore, persistLocal]
  );

  const saveReport: StoreContextValue["saveReport"] = useCallback(
    async (input) => {
      if (storageMode === "server") {
        try {
          const res = await fetch("/api/store/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input),
          });
          if (res.ok) {
            const saved = (await res.json()) as SavedReport;
            await refreshStore();
            return saved;
          }
        } catch {
          // fall through to localStorage
        }
      }
      const saved: SavedReport = { id: makeId(), ...input, generatedAt: new Date().toISOString() };
      persistLocal((prev) =>
        pushActivity(
          { ...prev, reports: [saved, ...prev.reports].slice(0, 50) },
          "report_saved",
          `Saved research report: ${saved.title}`,
          "/history"
        )
      );
      return saved;
    },
    [storageMode, refreshStore, persistLocal]
  );

  const deleteReport = useCallback(
    async (id: string) => {
      if (storageMode === "server") {
        try {
          const res = await fetch(`/api/store/reports?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
          if (res.ok) {
            await refreshStore();
            return;
          }
        } catch {
          // fall through to localStorage
        }
      }
      persistLocal((prev) => {
        const target = prev.reports.find((r) => r.id === id);
        return pushActivity(
          { ...prev, reports: prev.reports.filter((r) => r.id !== id) },
          "report_deleted",
          `Deleted research report: ${target?.title ?? id}`
        );
      });
    },
    [storageMode, refreshStore, persistLocal]
  );

  const clearAll = useCallback(async () => {
    if (storageMode === "server") {
      try {
        const res = await fetch("/api/store", { method: "DELETE" });
        if (res.ok) {
          await refreshStore();
          return;
        }
      } catch {
        // fall through to localStorage
      }
    }
    persistLocal(() => EMPTY_STORE);
  }, [storageMode, refreshStore, persistLocal]);

  return (
    <StoreContext.Provider
      value={{
        store,
        loading,
        error,
        storageMode,
        refreshStore,
        saveSimulation,
        deleteSimulation,
        toggleBookmark,
        isBookmarked,
        createNote,
        updateNote,
        deleteNote,
        saveReport,
        deleteReport,
        clearAll,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
