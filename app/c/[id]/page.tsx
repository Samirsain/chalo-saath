import { notFound } from 'next/navigation';
import { Gate } from '@/components/gate';
import { photosOf } from '@/lib/photos';
import { CITIES } from '@/lib/data';
import { getCompanion } from '@/lib/directory';
import { BookBar } from './parts';
import { ProfileView } from './profile-view';

export const revalidate = 60;
export const generateStaticParams = () => []; // built on the first visit, then served ready-made and refreshed every minute

export async function generateMetadata({ params }: PageProps<'/c/[id]'>) {
  const c = await getCompanion((await params).id);
  return { title: c ? `${c.name}, companion in ${CITIES[c.city].name}` : 'Companion' };
}

export default async function Profile({ params }: PageProps<'/c/[id]'>) {
  const c = await getCompanion((await params).id);
  if (!c || Object.keys(c.activities).length === 0) notFound();
  return (
    <Gate next={`/c/${c.id}`}><div className="pb-10">
      <ProfileView c={c} photos={photosOf(c.id)} />
      <BookBar id={c.id} name={c.name} from={Math.min(...Object.values(c.activities))} paused={c.paused} />
    </div></Gate>
  );
}
