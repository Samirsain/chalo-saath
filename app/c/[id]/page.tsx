import { notFound } from 'next/navigation';
import { photosOf } from '@/lib/photos';
import { CITIES, companion } from '@/lib/data';
import { BookBar } from './parts';
import { ProfileView } from './profile-view';

export async function generateMetadata({ params }: PageProps<'/c/[id]'>) {
  const c = companion((await params).id);
  return { title: c ? `${c.name}, companion in ${CITIES[c.city].name}` : 'Companion' };
}

export default async function Profile({ params }: PageProps<'/c/[id]'>) {
  const c = companion((await params).id);
  if (!c) notFound();
  return (
    <div className="pb-40">
      <ProfileView c={c} photos={photosOf(c.id)} />
      <BookBar id={c.id} name={c.name} from={Math.min(...Object.values(c.activities))} />
    </div>
  );
}
