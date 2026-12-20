import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateId, mutateStore } from "@/lib/store/serverStore";
import type { ResearchNote } from "@/lib/store/types";

const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(140),
  content: z.string().trim().min(1).max(5000),
  tags: z.array(z.string().trim().min(1).max(32)).max(8).default([]),
});

const updateNoteSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(140).optional(),
  content: z.string().trim().min(1).max(5000).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid note payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const note: ResearchNote = {
      id: generateId(),
      ...parsed.data,
      createdAt: now,
      updatedAt: now,
    };

    const saved = await mutateStore((store) => {
      store.notes.unshift(note);
      return {
        result: note,
        activity: {
          action: "note_created",
          label: `Created research note: ${note.title}`,
          targetHref: "/research",
        },
      };
    });

    return NextResponse.json(saved, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid note update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await mutateStore((store) => {
      const target = store.notes.find((n) => n.id === parsed.data.id);
      if (!target) return { result: null };
      if (parsed.data.title !== undefined) target.title = parsed.data.title;
      if (parsed.data.content !== undefined) target.content = parsed.data.content;
      if (parsed.data.tags !== undefined) target.tags = parsed.data.tags;
      target.updatedAt = new Date().toISOString();
      return {
        result: target,
        activity: {
          action: "note_updated",
          label: `Updated research note: ${target.title}`,
          targetHref: "/research",
        },
      };
    });

    if (!updated) return NextResponse.json({ error: "Note not found" }, { status: 404 });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });

  const removed = await mutateStore((store) => {
    const existing = store.notes.find((n) => n.id === id);
    if (!existing) return { result: false };
    store.notes = store.notes.filter((n) => n.id !== id);
    return {
      result: true,
      activity: {
        action: "note_deleted",
        label: `Deleted research note: ${existing.title}`,
      },
    };
  });

  if (!removed) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
