import { Suspense } from 'react';
import { Gate, Skeleton } from '@/components/gate';
import { OutingDetail } from './outing-detail';

export const metadata = { title: 'Outing' };
// The page is the same for everyone; the booking itself loads in the browser for the two people in it.
export const generateStaticParams = () => [];

export default async function Page({ params }: PageProps<'/outings/[id]'>) {
  const { id } = await params;
  return <Suspense fallback={<Skeleton />}><Gate next={`/outings/${id}`}><OutingDetail id={id} /></Gate></Suspense>;
}
