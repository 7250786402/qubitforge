import { NextRequest, NextResponse } from "next/server";
import { getQmsRewardSamples } from "@/lib/qms/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const bypass = req.nextUrl.searchParams.get("refresh") === "1";
    const countParam = Number(req.nextUrl.searchParams.get("count") ?? "6");
    const count = Number.isFinite(countParam) ? countParam : 6;
    const samples = await getQmsRewardSamples(count, bypass);
    return NextResponse.json(
      {
        samples,
        source: "https://testnet.qmsscan.io/api/v2/blocks/{height}",
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch block reward samples" },
      { status: 502 }
    );
  }
}
