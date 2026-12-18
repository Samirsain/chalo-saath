import { Suspense } from 'react';
import { Skeleton } from '@/components/gate';
import { getCompanions } from '@/lib/directory';
import { covers } from '@/lib/photos';
import { ExploreScreen } from './explore';

export const metadata = { title: 'Explore companions' };
export const revalidate = 60; // prebuilt, refreshed every minute: newly approved companions appear within a minute

export default async function Page() {
  const companions = await getCompanions();
  return <Suspense fallback={<Skeleton />}><ExploreScreen companions={companions} covers={covers(companions.map(c => c.id))} /></Suspense>;
}
