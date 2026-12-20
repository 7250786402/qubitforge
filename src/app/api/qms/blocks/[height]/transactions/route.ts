import { NextRequest, NextResponse } from "next/server";
import { getQmsBlockTransactions } from "@/lib/qms/explorer";
import { isValidTxOrBlockHash } from "@/lib/qms/format";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ height: string }> }
) {
  const { height } = await context.params;
  const trimmed = height.trim();
  if (!/^\d+$/.test(trimmed) && !isValidTxOrBlockHash(trimmed)) {
    return NextResponse.json({ error: "Invalid block identifier" }, { status: 400 });
  }

  try {
    const transactions = await getQmsBlockTransactions(trimmed);
    return NextResponse.json(
      {
        transactions,
        source: `https://testnet.qmsscan.io/api/v2/blocks/${trimmed}/transactions`,
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load block transactions" },
      { status: 502 }
    );
  }
}
