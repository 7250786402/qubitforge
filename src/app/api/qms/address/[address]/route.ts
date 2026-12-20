import { NextRequest, NextResponse } from "next/server";
import { getQmsAddressDetail } from "@/lib/qms/explorer";
import { isValidEvmAddress } from "@/lib/qms/format";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ address: string }> }
) {
  const { address } = await context.params;
  if (!isValidEvmAddress(address)) {
    return NextResponse.json({ error: "Invalid EVM address format" }, { status: 400 });
  }

  try {
    const detail = await getQmsAddressDetail(address);
    return NextResponse.json(
      {
        address: detail,
        source: `https://testnet.qmsscan.io/api/v2/addresses/${address}`,
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load address data" },
      { status: 502 }
    );
  }
}
