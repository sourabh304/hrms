import type { Metadata } from 'next';
import { CareerDetail } from '@/features/careers/components/careers';

export const metadata: Metadata = { title: 'Careers' };

export default async function CareerPage({ params }: { params: Promise<{ workspace: string; id: string }> }) {
  const { workspace, id } = await params;
  return <CareerDetail workspace={workspace} id={id} />;
}
