import { BlockDetailView } from "@/components/explorer/BlockDetailView";

export default async function BlockDetailPage({
  params,
}: {
  params: Promise<{ height: string }>;
}) {
  const { height } = await params;
  return <BlockDetailView identifier={height} />;
}
