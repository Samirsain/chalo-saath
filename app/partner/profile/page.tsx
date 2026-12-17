import { COMPANIONS } from '@/lib/data';
import { MAX_PHOTOS, photosOf } from '@/lib/photos';
import { ProfileEditor } from './editor';

export const metadata = { title: 'Your profile' };

export default function Page() {
  return <ProfileEditor seeded={Object.fromEntries(COMPANIONS.map(c => [c.id, photosOf(c.id)]))} max={MAX_PHOTOS} />;
}
