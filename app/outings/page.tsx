import { Gate } from '@/components/gate';
import { OutingList } from './outing-list';

export const metadata = { title: 'My outings' };

export default function Page() {
  return <Gate side="customer" next="/outings" instead="/partner/requests"><OutingList /></Gate>;
}
