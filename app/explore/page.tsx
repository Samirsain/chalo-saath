import { COMPANIONS } from '@/lib/data';
import { covers } from '@/lib/photos';
import { Explore } from './explore';

export const metadata = { title: 'Explore companions' };

export default async function Page({ searchParams }: PageProps<'/explore'>) {
  const sp = await searchParams;
  const pick = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
  return <Explore initialCity={pick(sp.city, 'jaipur')} initialActivity={pick(sp.activity, '')} covers={covers(COMPANIONS.map(c => c.id))} />;
}
