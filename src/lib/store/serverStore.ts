import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type { ActivityEvent, QubitForgeStore } from "./types";

const DEFAULT_STORE_PATH = path.join(process.cwd(), "data", "qubitforge-store.json");

function getStorePath(): string {
  return process.env.QUBITFORGE_STORE_PATH
    ? path.resolve(process.env.QUBITFORGE_STORE_PATH)
    : DEFAULT_STORE_PATH;
}

export function createEmptyStore(): QubitForgeStore {
  return {
    version: 1,
    simulations: [],
    bookmarks: [],
    notes: [],
    reports: [],
    activities: [],
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureDir(filePath: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

export async function readStore(): Promise<QubitForgeStore> {
  const filePath = getStorePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<QubitForgeStore>;
    return {
      version: 1,
      simulations: Array.isArray(parsed.simulations) ? parsed.simulations : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return createEmptyStore();
    }
    // Corrupt file fallback: do not crash app
    return createEmptyStore();
  }
}

async function writeStoreAtomic(store: QubitForgeStore): Promise<void> {
  const filePath = getStorePath();
  await ensureDir(filePath);
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(store, null, 2), "utf8");
  await fs.rename(tmpPath, filePath);
}

/**
 * Serializes mutations to avoid concurrent write races.
 */
export async function mutateStore<T>(
  mutator: (store: QubitForgeStore) => { result: T; activity?: Omit<ActivityEvent, "id" | "createdAt"> }
): Promise<T> {
  const run = writeQueue.then(async () => {
    const store = await readStore();
    const { result, activity } = mutator(store);
    if (activity) {
      store.activities.unshift({
        id: crypto.randomUUID(),
        ...activity,
        createdAt: new Date().toISOString(),
      });
      if (store.activities.length > 200) {
        store.activities = store.activities.slice(0, 200);
      }
    }
    await writeStoreAtomic(store);
    return result;
  });

  writeQueue = run.catch(() => undefined);
  return run;
}

export function generateId(): string {
  return crypto.randomUUID();
}
