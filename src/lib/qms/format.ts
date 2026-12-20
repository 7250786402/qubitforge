/**
 * Formatting and unit conversion utilities for QMS Network data.
 */

export function weiToQms(wei: string | bigint | null | undefined, decimals = 6): number {
  if (wei === null || wei === undefined || wei === "") return 0;
  try {
    const val = typeof wei === "bigint" ? wei : BigInt(wei);
    const divisor = 10n ** 18n;
    const whole = val / divisor;
    const frac = val % divisor;
    const fracStr = (frac < 0n ? -frac : frac).toString().padStart(18, "0").slice(0, decimals);
    const sign = val < 0n && whole === 0n ? "-" : "";
    return Number(`${sign}${whole.toString()}.${fracStr}`);
  } catch {
    return 0;
  }
}

export function weiToGwei(wei: string | bigint | null | undefined): number | null {
  if (wei === null || wei === undefined || wei === "") return null;
  try {
    const val = typeof wei === "bigint" ? wei : BigInt(wei);
    const whole = val / 1_000_000_000n;
    const frac = ((val % 1_000_000_000n) * 10000n) / 1_000_000_000n;
    return Number(`${whole}.${frac.toString().padStart(4, "0")}`);
  } catch {
    return null;
  }
}

export function hexToNumber(hex: string | null | undefined): number | null {
  if (!hex || typeof hex !== "string") return null;
  const parsed = Number.parseInt(hex, 16);
  return Number.isFinite(parsed) ? parsed : null;
}

export function hexToBigIntString(hex: string | null | undefined): string {
  if (!hex || typeof hex !== "string") return "0";
  try {
    return BigInt(hex).toString(10);
  } catch {
    return "0";
  }
}

export function decodeExtraDataAscii(hex: string | null | undefined): string | null {
  if (!hex || !hex.startsWith("0x") || hex.length <= 2) return null;
  try {
    const clean = hex.slice(2);
    let out = "";
    for (let i = 0; i < clean.length; i += 2) {
      const code = Number.parseInt(clean.slice(i, i + 2), 16);
      if (code >= 32 && code <= 126) {
        out += String.fromCharCode(code);
      } else {
        return null;
      }
    }
    return out.trim() || null;
  } catch {
    return null;
  }
}

export function shortenAddress(address: string, chars = 4): string {
  if (!address) return "—";
  if (address.length <= chars * 2 + 4) return address;
  return `${address.slice(0, chars + 2)}…${address.slice(-chars)}`;
}

export function shortenHash(hash: string, start = 8, end = 6): string {
  if (!hash) return "—";
  if (hash.length <= start + end + 2) return hash;
  return `${hash.slice(0, start)}…${hash.slice(-end)}`;
}

export function formatNumber(value: number | null | undefined, maximumFractionDigits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Data unavailable";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits }).format(value);
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Data unavailable";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Data unavailable";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatRelativeTime(isoOrUnix: string | number | null | undefined): string {
  if (!isoOrUnix) return "—";
  const ms = typeof isoOrUnix === "number" ? (isoOrUnix < 1e12 ? isoOrUnix * 1000 : isoOrUnix) : Date.parse(isoOrUnix);
  if (!Number.isFinite(ms)) return "—";
  const diffSec = Math.round((Date.now() - ms) / 1000);
  if (diffSec < 0) return `in ${Math.abs(diffSec)}s`;
  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function formatTimestamp(isoOrUnix: string | number | null | undefined): string {
  if (!isoOrUnix) return "Data unavailable";
  const ms = typeof isoOrUnix === "number" ? (isoOrUnix < 1e12 ? isoOrUnix * 1000 : isoOrUnix) : Date.parse(isoOrUnix);
  if (!Number.isFinite(ms)) return "Data unavailable";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(new Date(ms)) + " UTC";
}

export function formatQms(value: number | null | undefined, maxDecimals = 4): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "Data unavailable";
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value)} QMS`;
}

export function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
}

export function isValidTxOrBlockHash(hash: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(hash.trim());
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
