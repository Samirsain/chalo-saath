import { getCompanions } from '@/lib/directory';
import { covers } from '@/lib/photos';
import { Explore } from './explore';

export const metadata = { title: 'Explore companions' };
export const revalidate = 60; // newly approved companions appear within a minute

export default async function Page({ searchParams }: PageProps<'/explore'>) {
  const sp = await searchParams;
  const pick = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
  const companions = await getCompanions();
  return <Explore companions={companions} initialCity={pick(sp.city, 'jaipur')} initialActivity={pick(sp.activity, '')} covers={covers(companions.map(c => c.id))} />;
}
