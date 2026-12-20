import { NextRequest, NextResponse } from "next/server";
import { getQmsNetworkStatus } from "@/lib/qms/rpc";
import {
  getQmsBackendVersion,
  getQmsDailyTransactions,
  getQmsRecentBlocks,
  getQmsStats,
} from "@/lib/qms/explorer";
import { deriveMinerProfiles, summarizeBlockSample } from "@/lib/qms/analytics";
import type { QmsOverviewPayload } from "@/lib/qms/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const bypass = req.nextUrl.searchParams.get("refresh") === "1";
  const rpcOverride = req.nextUrl.searchParams.get("rpc");
  const errors: string[] = [];

  const [statusRes, statsRes, blocksRes, dailyRes, versionRes] = await Promise.allSettled([
    getQmsNetworkStatus({ rpcUrlOverride: rpcOverride, bypassCache: bypass }),
    getQmsStats(bypass),
    getQmsRecentBlocks({ pages: 1, bypassCache: bypass }),
    getQmsDailyTransactions(bypass),
    getQmsBackendVersion(),
  ]);

  const status =
    statusRes.status === "fulfilled"
      ? statusRes.value
      : {
          connected: false,
          chainId: null,
          chainIdHex: null,
          networkVersion: null,
          clientVersion: null,
          syncing: null,
          rpcLatencyMs: null,
          explorerLatencyMs: null,
          explorerBackendVersion: null,
          rpcEndpoint: "https://rpc.testnet.qms.finance",
          explorerEndpoint: "https://testnet.qmsscan.io",
          wsEndpoint: "wss://rpc.testnet.qms.finance",
          latestBlock: null,
          safeBlock: null,
          finalizedBlock: null,
          safeEqualsFinalized: null,
          finalityLagBlocks: null,
          gasPriceWei: null,
          gasPriceGwei: null,
          maxPriorityFeeWei: null,
          fetchedAt: new Date().toISOString(),
          errors: [String(statusRes.reason?.message ?? statusRes.reason)],
        };

  if (status.errors.length > 0) errors.push(...status.errors);

  let stats = null;
  if (statsRes.status === "fulfilled") {
    stats = statsRes.value.stats;
    status.explorerLatencyMs = statsRes.value.latencyMs;
  } else {
    errors.push(`Explorer stats: ${String(statsRes.reason?.message ?? statsRes.reason)}`);
  }

  if (versionRes.status === "fulfilled") {
    status.explorerBackendVersion = versionRes.value;
  }

  const recentBlocks = blocksRes.status === "fulfilled" ? blocksRes.value.blocks : [];
  if (blocksRes.status !== "fulfilled") {
    errors.push(`Recent blocks: ${String(blocksRes.reason?.message ?? blocksRes.reason)}`);
  }

  const dailyTransactions = dailyRes.status === "fulfilled" ? dailyRes.value : [];
  if (dailyRes.status !== "fulfilled") {
    errors.push(`Daily tx chart: ${String(dailyRes.reason?.message ?? dailyRes.reason)}`);
  }

  const miners = deriveMinerProfiles(recentBlocks);
  const sample = summarizeBlockSample(recentBlocks);

  const payload: QmsOverviewPayload = {
    status,
    stats,
    recentBlocks,
    dailyTransactions,
    miners,
    sampleMeta: {
      ...sample,
      fetchedAt: new Date().toISOString(),
    },
    errors,
  };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
