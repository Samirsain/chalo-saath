import { notFound } from 'next/navigation';
import { getCompanion } from '@/lib/directory';
import { BookFlow } from './book-flow';

export const metadata = { title: 'Book an outing' };

export default async function Book({ params }: PageProps<'/book/[companionId]'>) {
  const c = await getCompanion((await params).companionId);
  if (!c) notFound();
  return <BookFlow c={c} />;
}
