"use client";

import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="qf-card border-red-200 bg-red-50/40 max-w-md w-full p-8 text-center space-y-4">
        <div className="mx-auto h-11 w-11 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-ink">Something went wrong</h1>
          <p className="text-xs text-ink-secondary mt-1 break-words">
            {error.message || "An unexpected client error occurred."}
          </p>
        </div>
        <Button size="sm" onClick={() => reset()}>
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </Button>
      </div>
    </div>
  );
}
