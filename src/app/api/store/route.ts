import { NextResponse } from "next/server";
import { createEmptyStore, mutateStore, readStore } from "@/lib/store/serverStore";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await readStore();
  return NextResponse.json(store, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE() {
  const cleared = await mutateStore((store) => {
    const empty = createEmptyStore();
    store.simulations = empty.simulations;
    store.bookmarks = empty.bookmarks;
    store.notes = empty.notes;
    store.reports = empty.reports;
    store.activities = [];
    return {
      result: { ok: true },
      activity: {
        action: "store_cleared",
        label: "Cleared saved simulations, bookmarks, notes, and reports",
      },
    };
  });
  return NextResponse.json(cleared);
}
