import type { Metadata } from 'next';
import { CareersList } from '@/features/careers/components/careers';

export const metadata: Metadata = { title: 'Careers' };

export default async function WorkspaceCareersPage({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  return <CareersList workspace={workspace} />;
}
