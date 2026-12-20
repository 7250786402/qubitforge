import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateId, mutateStore } from "@/lib/store/serverStore";
import type { BookmarkedBlock } from "@/lib/store/types";

const bookmarkSchema = z.object({
  height: z.number().int().nonnegative(),
  hash: z.string().trim().min(2).max(100),
  miner: z.string().trim().max(100).default(""),
  difficulty: z.number().nonnegative().default(0),
  finality: z.string().trim().max(40).default("unknown"),
  note: z.string().trim().max(500).default(""),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bookmarkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid bookmark payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = await mutateStore((store) => {
      const existing = store.bookmarks.find((b) => b.height === parsed.data.height);
      if (existing) {
        existing.note = parsed.data.note || existing.note;
        existing.finality = parsed.data.finality || existing.finality;
        return {
          result: existing,
        };
      }
      const entry: BookmarkedBlock = {
        id: generateId(),
        ...parsed.data,
        createdAt: new Date().toISOString(),
      };
      store.bookmarks.unshift(entry);
      if (store.bookmarks.length > 200) store.bookmarks = store.bookmarks.slice(0, 200);
      return {
        result: entry,
        activity: {
          action: "block_bookmarked",
          label: `Bookmarked QMS block #${entry.height.toLocaleString("en-US")}`,
          targetHref: `/explorer/${entry.height}`,
        },
      };
    });

    return NextResponse.json(saved, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const heightRaw = req.nextUrl.searchParams.get("height");
  if (!id && !heightRaw) {
    return NextResponse.json({ error: "Provide id or height query parameter" }, { status: 400 });
  }
  const height = heightRaw && /^\d+$/.test(heightRaw) ? Number(heightRaw) : null;

  const removed = await mutateStore((store) => {
    const target = store.bookmarks.find((b) => (id ? b.id === id : b.height === height));
    if (!target) return { result: false };
    store.bookmarks = store.bookmarks.filter((b) => b.id !== target.id);
    return {
      result: true,
      activity: {
        action: "bookmark_removed",
        label: `Removed bookmark for block #${target.height.toLocaleString("en-US")}`,
      },
    };
  });

  if (!removed) return NextResponse.json({ error: "Bookmark not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
