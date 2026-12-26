'use client';
import Link from 'next/link';
import type { Companion } from '@/lib/data';
import { getCompanion } from '@/lib/directory';
import { useLoad } from '@/lib/use-load';
import { Skeleton } from './gate';
import { Empty } from './ui';

export function LoadFailed({ retry }: { retry: () => void }) {
  return <div className="wrap py-10"><Empty icon="search" title="We couldn’t load this"><p>Check your internet connection.</p><button type="button" className="btn-primary mt-4" onClick={retry}>Try again</button></Empty></div>;
}

/** Loads one companion for the signed-in person, then shows the screen. */
export function WithCompanion({ id, children }: { id: string; children: (c: Companion) => React.ReactNode }) {
  const { data: c, failed, retry } = useLoad(id, getCompanion);
  if (failed) return <LoadFailed retry={retry} />;
  if (c === undefined) return <Skeleton />;
  if (!c || Object.keys(c.activities).length === 0) return (
    <div className="wrap py-10"><Empty icon="user" title="This profile isn’t available"><p>It may be in another city, paused, or no longer on Chalo Saath.</p><Link href="/explore" className="btn-primary mt-4">Find a companion</Link></Empty></div>
  );
  return <>{children(c)}</>;
}
