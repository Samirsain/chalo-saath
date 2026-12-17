import { notFound } from 'next/navigation';
import { companion } from '@/lib/data';
import { BookFlow } from './book-flow';

export const metadata = { title: 'Book an outing' };

export default async function Book({ params }: PageProps<'/book/[companionId]'>) {
  const c = companion((await params).companionId);
  if (!c) notFound();
  return <BookFlow c={c} />;
}
