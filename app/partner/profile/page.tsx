import { ME_COMPANION } from '@/lib/data';
import { MAX_PHOTOS, photosOf } from '@/lib/photos';
import { ProfileEditor } from './editor';

export const metadata = { title: 'Your profile' };

export default function Page() {
  return <ProfileEditor photos={photosOf(ME_COMPANION)} max={MAX_PHOTOS} />;
}
