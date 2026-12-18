import { Gate } from '@/components/gate';
import { MessageList } from '@/components/message-list';

export const metadata = { title: 'Messages' };

export default function Page() {
  return <Gate side="customer" title="Your messages" next="/messages" instead="/partner/messages"><MessageList side="customer" /></Gate>;
}
