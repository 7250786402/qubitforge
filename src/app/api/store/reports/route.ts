import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateId, mutateStore } from "@/lib/store/serverStore";
import type { SavedReport } from "@/lib/store/types";

const saveReportSchema = z.object({
  title: z.string().trim().min(1).max(140),
  reportType: z.enum(["network_snapshot", "solver_comparison", "difficulty_analysis"]),
  source: z.string().trim().min(1).max(200),
  metrics: z.record(z.union([z.number(), z.string(), z.null()])),
  rows: z.array(z.record(z.union([z.number(), z.string(), z.null()]))).max(250),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = saveReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid report payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const report: SavedReport = {
      id: generateId(),
      ...parsed.data,
      generatedAt: new Date().toISOString(),
    };

    const saved = await mutateStore((store) => {
      store.reports.unshift(report);
      if (store.reports.length > 50) store.reports = store.reports.slice(0, 50);
      return {
        result: report,
        activity: {
          action: "report_saved",
          label: `Saved research report: ${report.title}`,
          targetHref: "/history",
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
    const existing = store.reports.find((r) => r.id === id);
    if (!existing) return { result: false };
    store.reports = store.reports.filter((r) => r.id !== id);
    return {
      result: true,
      activity: {
        action: "report_deleted",
        label: `Deleted research report: ${existing.title}`,
      },
    };
  });

  if (!removed) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
