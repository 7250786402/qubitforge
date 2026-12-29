/**
 * Resilient HTTP helpers with timeout, exponential backoff retry,
 * rate-limit awareness, and lightweight in-memory TTL caching.
 */

export interface FetchWithRetryOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  headers?: Record<string, string>;
  method?: "GET" | "POST";
  body?: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    return null;
  }
  return entry.value as T;
}

export function getStaleCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.staleUntil) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  if (ttlMs <= 0) return;
  if (cache.size > 400) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  const now = Date.now();
  cache.set(key, {
    value,
    expiresAt: now + ttlMs,
    staleUntil: now + Math.max(ttlMs * 8, 120_000),
  });
}

export function clearQmsCache(): void {
  cache.clear();
  inflight.clear();
}

/**
 * Deduplicates concurrent requests, caches responses for ttlMs, and serves
 * stale-while-revalidate data on transient upstream 429/5xx failures.
 */
export async function cachedFetch<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  bypassCache = false
): Promise<T> {
  if (!bypassCache) {
    const hit = getCached<T>(key);
    if (hit !== null) return hit;

    const pending = inflight.get(key);
    if (pending) return pending as Promise<T>;
  }

  const promise = loader()
    .then((result) => {
      setCached(key, result, ttlMs);
      return result;
    })
    .catch((err) => {
      const stale = getStaleCached<T>(key);
      if (stale !== null) {
        return stale;
      }
      throw err;
    })
    .finally(() => {
      inflight.delete(key);
    });

  if (!bypassCache) {
    inflight.set(key, promise);
  }
  return promise;
}

export function computeBackoffDelay(attempt: number, baseDelayMs: number, retryAfterHeader?: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 15) {
      return seconds * 1000;
    }
  }
  const exp = baseDelayMs * Math.pow(2, attempt);
  const jitter = Math.random() * Math.min(250, baseDelayMs);
  return Math.min(6000, exp + jitter);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class UpstreamError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly retryable = false
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

export async function fetchJsonWithRetry<T>(
  url: string,
  options: FetchWithRetryOptions = {}
): Promise<{ data: T; latencyMs: number }> {
  const {
    timeoutMs = 8000,
    maxRetries = 2,
    baseDelayMs = 350,
    headers = {},
    method = "GET",
    body,
  } = options;

  let lastError: Error | null = null;
  const overallStart = Date.now();

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: "application/json",
          ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body,
        signal: controller.signal,
        cache: "no-store",
      });

      if (response.status === 429 || response.status >= 500) {
        const retryAfter = response.headers.get("retry-after");
        const err = new UpstreamError(
          `Upstream returned HTTP ${response.status}`,
          response.status,
          true
        );
        if (attempt < maxRetries) {
          await sleep(computeBackoffDelay(attempt, baseDelayMs, retryAfter));
          lastError = err;
          continue;
        }
        throw err;
      }

      if (!response.ok) {
        throw new UpstreamError(
          `Upstream returned HTTP ${response.status}`,
          response.status,
          false
        );
      }

      const data = (await response.json()) as T;
      return { data, latencyMs: Date.now() - overallStart };
    } catch (error) {
      if (error instanceof UpstreamError && !error.retryable) {
        throw error;
      }
      const isAbort = error instanceof Error && error.name === "AbortError";
      lastError = isAbort
        ? new UpstreamError(`Request timed out after ${timeoutMs}ms`, undefined, true)
        : error instanceof Error
          ? error
          : new Error("Unknown network error");

      if (attempt < maxRetries) {
        await sleep(computeBackoffDelay(attempt, baseDelayMs));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new UpstreamError("Request failed after retries");
}

/**
 * Validates an optional custom RPC URL override to reduce SSRF risk.
 * Only permits https:// URLs pointing to public QMS / dRPC hosts or explicit localhost.
 */
export function sanitizeRpcEndpoint(candidate?: string | null): string {
  const defaultRpc = process.env.QMS_RPC_URL || "https://rpc.testnet.qms.finance";
  if (!candidate || typeof candidate !== "string") return defaultRpc;
  try {
    const parsed = new URL(candidate.trim());
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      return defaultRpc;
    }
    const allowedHosts = [
      "rpc.testnet.qms.finance",
      "qms-testnet.drpc.org",
      "lb.drpc.org",
      "localhost",
      "127.0.0.1",
    ];
    if (!allowedHosts.includes(parsed.hostname)) {
      return defaultRpc;
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return defaultRpc;
  }
}
