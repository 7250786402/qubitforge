import React, { Suspense } from "react";
import { WorkSimulatorView } from "@/components/simulator/WorkSimulatorView";
import { Skeleton } from "@/components/ui/primitives";

export default function SimulatorPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <WorkSimulatorView />
    </Suspense>
  );
}
