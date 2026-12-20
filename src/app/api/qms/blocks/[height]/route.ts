import { NextRequest, NextResponse } from "next/server";
import { getQmsBlockDetail } from "@/lib/qms/explorer";
import { isValidTxOrBlockHash } from "@/lib/qms/format";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ height: string }> }
) {
  const { height } = await context.params;
  const trimmed = height.trim();
  if (!/^\d+$/.test(trimmed) && !isValidTxOrBlockHash(trimmed)) {
    return NextResponse.json(
      { error: "Invalid block height or block hash" },
      { status: 400 }
    );
  }

  try {
    const bypass = req.nextUrl.searchParams.get("refresh") === "1";
    const { block, withdrawals } = await getQmsBlockDetail(trimmed, bypass);
    return NextResponse.json(
      {
        block,
        withdrawals,
        fetchedAt: new Date().toISOString(),
        source: `https://testnet.qmsscan.io/api/v2/blocks/${trimmed}`,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load block details" },
      { status: 502 }
    );
  }
}
