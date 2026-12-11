import { WorkspaceDetailPage } from '@/features/platform/components/workspace-detail';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkspaceDetailPage id={id} />;
}
