import type { Metadata } from 'next';
import { CareersFinder } from '@/features/careers/components/careers';

export const metadata: Metadata = { title: 'Careers' };

export default function CareersPage() {
  return <CareersFinder />;
}
