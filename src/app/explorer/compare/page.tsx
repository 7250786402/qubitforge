import React, { Suspense } from "react";
import { BlockCompareView } from "@/components/explorer/BlockCompareView";
import { Skeleton } from "@/components/ui/primitives";

export default function CompareBlocksPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <BlockCompareView />
    </Suspense>
  );
}
