import { NextRequest, NextResponse } from "next/server";
import { getQmsNetworkStatus } from "@/lib/qms/rpc";
import { getQmsBackendVersion, getQmsStats } from "@/lib/qms/explorer";
import { clearQmsCache } from "@/lib/qms/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rpcOverride = req.nextUrl.searchParams.get("rpc");
  const flush = req.nextUrl.searchParams.get("flush") === "1";
  if (flush) clearQmsCache();

  const [statusRes, statsRes, versionRes] = await Promise.allSettled([
    getQmsNetworkStatus({ rpcUrlOverride: rpcOverride, bypassCache: true }),
    getQmsStats(true),
    getQmsBackendVersion(),
  ]);

  const status = statusRes.status === "fulfilled" ? statusRes.value : null;
  if (status) {
    if (statsRes.status === "fulfilled") {
      status.explorerLatencyMs = statsRes.value.latencyMs;
    }
    if (versionRes.status === "fulfilled") {
      status.explorerBackendVersion = versionRes.value;
    }
  }

  return NextResponse.json(
    {
      rpcOk: Boolean(status?.connected),
      explorerOk: statsRes.status === "fulfilled",
      status,
      explorerLatencyMs: statsRes.status === "fulfilled" ? statsRes.value.latencyMs : null,
      explorerError:
        statsRes.status === "rejected"
          ? String(statsRes.reason?.message ?? statsRes.reason)
          : null,
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
