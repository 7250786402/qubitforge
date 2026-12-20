import React, { Suspense } from "react";
import { PouwExplorerView } from "@/components/explorer/PouwExplorerView";
import { Skeleton } from "@/components/ui/primitives";

export default function ExplorerPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <PouwExplorerView />
    </Suspense>
  );
}
