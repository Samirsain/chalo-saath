'use client';
import Link from 'next/link';
import { ACTIVITIES, companion, customer } from '@/lib/data';
import { dayWord, timeOf, when } from '@/lib/format';
import { useDemo, useNow } from '@/lib/store';
import { ThingTile } from './scene';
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
        <>
        <ul className="space-y-2.5">
          {open.map(({ b, last }, i) => {
            const c = companion(b.companionId), cu = customer(b.customerId);
            const who = side === 'customer' ? { name: c?.name ?? 'Companion', tint: c?.tint ?? 'var(--color-teal)', src: c?.photo } : { name: cu.name, tint: 'var(--color-deep)', src: cu.photo };
            return (
              <li key={b.id} className="enter" style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}>
                <Link href={`/outings/${b.id}${side === 'companion' ? '?as=companion' : ''}#chat`} transitionTypes={['nav-forward']} className="card flex gap-3.5 p-4 transition-[scale] duration-(--dur-short) ease-out active:scale-[0.98]">
                  {/* Who, with what you are doing together at their shoulder */}
                  <span className="relative h-fit shrink-0"><Avatar {...who} size="size-14" /><ThingTile k={b.activity} className="absolute -right-2 -bottom-3 size-8 rounded-full ring-2 ring-surface" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2"><span className="text-lg leading-tight font-semibold text-ink">{who.name}</span>{last && <span className="shrink-0 text-xs text-muted tabular-nums">{now - last.at < 864e5 ? timeOf(last.at) : when(last.at).split(',')[0]}</span>}</span>
                    <span className="block truncate text-sm text-muted">{dayWord(b.startAt, now)}, {timeOf(b.startAt)}, {ACTIVITIES[b.activity].short.toLowerCase()}</span>
                    {/* The last thing said, as the bubble it is in the chat */}
                    <span className={`mt-2.5 line-clamp-2 w-fit max-w-full rounded-2xl px-3.5 py-2 text-sm ${!last ? 'bg-teal-50 font-semibold text-teal-700' : last.from === side ? 'ml-auto rounded-br-md bg-teal-50 text-ink' : last.from === 'system' ? 'bg-paper text-ink-2' : 'rounded-bl-md bg-paper-2 text-ink'}`}>{last ? <>{last.from === side && <span className="sr-only">You: </span>}{last.body}</> : `Say hello to ${who.name}`}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 px-4 text-center text-sm text-muted">Each chat closes 24 hours after the outing.</p>
        </>
      )}
    </div>
  );
}
