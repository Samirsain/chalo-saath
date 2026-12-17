'use client';
import Link from 'next/link';
import { Avatar, Empty, PageHead } from '@/components/ui';
import { ACTIVITIES, ME_CUSTOMER, companion } from '@/lib/data';
import { when } from '@/lib/format';
import { useDemo, useNow } from '@/lib/store';

/** Chats exist only for active bookings: open on acceptance, closed 24 hours after the outing. */
export default function Messages() {
  const { bookings, messages } = useDemo();
  const now = useNow();
  const open = bookings.filter(b => b.customerId === ME_CUSTOMER && (b.status === 'accepted' || b.status === 'checked_in' || (b.status === 'completed' && now < b.startAt + b.hours * 36e5 + 24 * 36e5)));

  return (
    <div className="wrap max-w-3xl py-10">
      <PageHead title="Messages">Chats are tied to a booking. They open when it’s accepted and close 24 hours after the outing.</PageHead>
      {open.length === 0 ? (
        <Empty icon="chat" art="/images/messages-locked.webp" title="Chat opens after booking"><p className="mb-3">Messages open when a companion accepts your booking, and close 24 hours after the outing. No chats before that, so no one can pressure you.</p><Link href="/explore" className="btn-primary">Find a companion</Link></Empty>
      ) : (
        <ul className="card divide-y divide-rule">
          {open.map(b => {
            const c = companion(b.companionId)!;
            const last = messages.filter(m => m.bookingId === b.id && !m.flagged?.startsWith('Blocked')).at(-1);
            return (
              <li key={b.id}>
                <Link href={`/outings/${b.id}#chat`} className="flex items-center gap-3 p-4 hover:bg-teal-50/50">
                  <Avatar name={c.name} tint={c.tint} size="size-11" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{c.name}<span className="font-normal text-muted">, {ACTIVITIES[b.activity].short}, {when(b.startAt)}</span></p>
                    <p className="truncate text-sm text-muted">{last?.body ?? 'No messages yet'}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
