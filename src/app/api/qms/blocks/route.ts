import { NextRequest, NextResponse } from "next/server";
import { getQmsRecentBlocks } from "@/lib/qms/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const pagesParam = Number(req.nextUrl.searchParams.get("pages") ?? "1");
    const pages = Number.isFinite(pagesParam) ? Math.min(3, Math.max(1, pagesParam)) : 1;
    const cursorRaw = req.nextUrl.searchParams.get("cursor");
    const startBlockNumber =
      cursorRaw && /^\d+$/.test(cursorRaw) ? Number(cursorRaw) : undefined;
    const bypassCache = req.nextUrl.searchParams.get("refresh") === "1";

    const result = await getQmsRecentBlocks({ pages, startBlockNumber, bypassCache });
    return NextResponse.json(
      {
        ...result,
        source: "https://testnet.qmsscan.io/api/v2/blocks?type=block",
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch QMS blocks" },
      { status: 502 }
    );
  }
}
