import { Suspense } from 'react';
import { Skeleton } from '@/components/gate';
import { ExploreScreen } from './explore';

export const metadata = { title: 'Explore companions' };

export default function Page() {
  return <Suspense fallback={<Skeleton />}><ExploreScreen /></Suspense>;
}
