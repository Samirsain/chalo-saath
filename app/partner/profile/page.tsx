import { Suspense } from 'react';
import { Skeleton } from '@/components/gate';
import { PartnerProfile } from './partner-profile';

export const metadata = { title: 'Your profile' };

export default function Page() {
  return <Suspense fallback={<Skeleton />}><PartnerProfile /></Suspense>;
}
