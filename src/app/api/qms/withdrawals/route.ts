import { NextRequest, NextResponse } from "next/server";
import { getQmsRecentWithdrawals } from "@/lib/qms/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const bypass = req.nextUrl.searchParams.get("refresh") === "1";
    const withdrawals = await getQmsRecentWithdrawals(bypass);
    return NextResponse.json(
      {
        withdrawals,
        source: "https://testnet.qmsscan.io/api/v2/withdrawals",
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch withdrawals" },
      { status: 502 }
    );
  }
}
