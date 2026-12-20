import { NextRequest, NextResponse } from "next/server";
import { getQmsRecentBlocks } from "@/lib/qms/explorer";
import { deriveMinerProfiles, summarizeBlockSample } from "@/lib/qms/analytics";
import type { QmsSolverDirectoryPayload } from "@/lib/qms/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const pagesParam = Number(req.nextUrl.searchParams.get("pages") ?? "2");
    const pages = Number.isFinite(pagesParam) ? Math.min(3, Math.max(1, pagesParam)) : 2;
    const bypass = req.nextUrl.searchParams.get("refresh") === "1";

    const { blocks, pagesFetched } = await getQmsRecentBlocks({ pages, bypassCache: bypass });
    const miners = deriveMinerProfiles(blocks);
    const sample = summarizeBlockSample(blocks);

    const payload: QmsSolverDirectoryPayload = {
      miners,
      blocks,
      sampleMeta: {
        ...sample,
        pagesFetched,
        fetchedAt: new Date().toISOString(),
      },
      warnings: [
        "Profiles reflect only winning block producers observed within this sampled window on QMS Testnet v1.",
        "Failed solver attempts, solution quality scores, and global rankings are not exposed in public QMS v1 APIs.",
      ],
    };

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to derive solver profiles" },
      { status: 502 }
    );
  }
}
