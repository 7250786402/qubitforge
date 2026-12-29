import { NextRequest, NextResponse } from "next/server";
import { getQmsSmartContracts } from "@/lib/qms/explorer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const bypass = req.nextUrl.searchParams.get("refresh") === "1";
    const contracts = await getQmsSmartContracts(bypass);
    return NextResponse.json(
      {
        contracts,
        source: "https://testnet.qmsscan.io/api/v2/smart-contracts",
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch smart contracts" },
      { status: 502 }
    );
  }
}
