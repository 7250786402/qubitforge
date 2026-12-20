import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="qf-card-tinted max-w-md w-full p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-soft border border-brand-border text-brand-deep flex items-center justify-center font-mono font-semibold">
          404
        </div>
        <div>
          <h1 className="text-lg font-semibold text-ink">Page not found</h1>
          <p className="text-xs text-ink-secondary mt-1">
            The route or QMS block record you requested doesn&apos;t exist in QubitForge.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-deep text-white px-3.5 py-2 text-xs font-medium shadow-sm hover:bg-brand-hover"
          >
            <Home className="h-3.5 w-3.5" /> Overview
          </Link>
          <Link
            href="/explorer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-brand-border text-ink px-3.5 py-2 text-xs font-medium hover:bg-brand-light"
          >
            <Compass className="h-3.5 w-3.5" /> PoUW Explorer
          </Link>
        </div>
      </div>
    </div>
  );
}
