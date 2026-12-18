import { MessageList } from '@/components/message-list';

export const metadata = { title: 'Messages' };

export default function Page() {
  return <MessageList side="companion" />;
}
