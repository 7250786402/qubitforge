import React, { Suspense } from "react";
import { SolverIntelligenceView } from "@/components/solvers/SolverIntelligenceView";
import { Skeleton } from "@/components/ui/primitives";

export default function SolversPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <SolverIntelligenceView />
    </Suspense>
  );
}
