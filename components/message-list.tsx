'use client';
import Link from 'next/link';
import { ACTIVITIES, companion, customer } from '@/lib/data';
import { timeOf, when } from '@/lib/format';
import { useDemo, useNow } from '@/lib/store';
import { Avatar, Empty, PageHead } from './ui';

/** Open chats, newest message first, from either side. A chat exists only while its booking is active, and for 24 hours after. */
export function MessageList({ side }: { side: 'customer' | 'companion' }) {
  const { bookings, messages, me } = useDemo();
  const now = useNow();
  const open = bookings
    .filter(b => (side === 'customer' ? b.customerId === me.customer : b.companionId === me.companion))
    .filter(b => b.status === 'accepted' || b.status === 'checked_in' || (b.status === 'completed' && now < b.startAt + (b.hours + 24) * 36e5))
    .map(b => ({ b, last: messages.filter(m => m.bookingId === b.id && !m.flagged?.startsWith('Blocked')).at(-1) }))
    .sort((x, y) => (y.last?.at ?? 0) - (x.last?.at ?? 0));

  return (
    <div className="wrap pt-6 pb-8">
      <PageHead title="Messages" />
      {open.length === 0 ? (
        <Empty icon="chat" art="/images/messages-locked.webp" title="No open chats">
          <p>{side === 'customer' ? 'A chat opens when a companion accepts your booking, and closes 24 hours after the outing.' : 'A chat opens when you accept a request, and closes 24 hours after the outing.'}</p>
          <Link href={side === 'customer' ? '/explore' : '/partner/requests'} className="btn-primary mt-4">{side === 'customer' ? 'Find a companion' : 'See requests'}</Link>
        </Empty>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {open.map(({ b, last }) => {
            const c = companion(b.companionId), cu = customer(b.customerId);
            const who = side === 'customer' ? { name: c?.name ?? 'Companion', tint: c?.tint ?? 'var(--color-teal)', src: c?.photo } : { name: cu.name, tint: 'var(--color-deep)', src: cu.photo };
            return (
              <li key={b.id}>
                <Link href={`/outings/${b.id}${side === 'companion' ? '?as=companion' : ''}#chat`} transitionTypes={['nav-forward']} className="-mx-(--gutter) flex items-center gap-3 px-(--gutter) py-3.5 hover:bg-paper-2 active:bg-paper-2">
                  <Avatar {...who} size="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2"><span className="font-semibold text-ink">{who.name}</span>{last && <span className="shrink-0 text-xs text-muted tabular-nums">{now - last.at < 864e5 ? timeOf(last.at) : when(last.at).split(',')[0]}</span>}</span>
                    <span className="block truncate text-sm text-ink-2">{last ? `${last.from === side ? 'You: ' : ''}${last.body}` : 'No messages yet'}</span>
                    <span className="block truncate text-xs text-muted">{ACTIVITIES[b.activity].short}, {when(b.startAt)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
