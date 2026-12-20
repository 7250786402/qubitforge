import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateId, mutateStore } from "@/lib/store/serverStore";
import type { SavedSimulation } from "@/lib/store/types";

const saveSimSchema = z.object({
  title: z.string().trim().min(1).max(120),
  problemType: z.enum(["portfolio", "route", "allocation", "scheduling"]),
  seed: z.number().int().min(1).max(999999),
  parameters: z.record(z.unknown()),
  resultSummary: z.record(z.union([z.number(), z.string(), z.boolean()])),
  resultPayload: z.record(z.unknown()),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = saveSimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid simulation payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const simulation: SavedSimulation = {
      id: generateId(),
      ...parsed.data,
      origin: "local_simulation",
      createdAt: new Date().toISOString(),
    };

    const saved = await mutateStore((store) => {
      store.simulations.unshift(simulation);
      if (store.simulations.length > 100) store.simulations = store.simulations.slice(0, 100);
      return {
        result: simulation,
        activity: {
          action: "simulation_saved",
          label: `Saved ${simulation.problemType} simulation: ${simulation.title}`,
          targetHref: `/simulator?load=${simulation.id}`,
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
  if (!id) return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });

  const removed = await mutateStore((store) => {
    const existing = store.simulations.find((s) => s.id === id);
    if (!existing) return { result: false };
    store.simulations = store.simulations.filter((s) => s.id !== id);
    return {
      result: true,
      activity: {
        action: "simulation_deleted",
        label: `Deleted simulation: ${existing.title}`,
      },
    };
  });

  if (!removed) return NextResponse.json({ error: "Simulation not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
