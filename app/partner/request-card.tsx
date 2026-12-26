'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { PlaceCard } from '@/components/place';
import { Avatar, Stars } from '@/components/ui';
import { ACTIVITIES, customer, type Booking } from '@/lib/data';
import { hoursLabel, inr, span } from '@/lib/format';
import { ACCEPT_WINDOW_H, price } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';

function answer(b: Booking, status: 'accepted' | 'declined') {
  return update(s => ({
    bookings: s.bookings.map(x => (x.id === b.id ? { ...x, status, ...(status === 'declined' ? { refund: 100 } : {}) } : x)),
    messages: [...s.messages, { id: uid('m'), bookingId: b.id, from: 'system', body: status === 'accepted' ? 'Accepted. Chat is open until 24 hours after the outing.' : 'Declined.', at: Date.now() }],
  }));
}

/** What a companion sees before accepting: who, what, where, when, and their net pay. */
export function RequestCard({ b }: { b: Booking }) {
  const now = useNow();
  const { profile } = useDemo();
  const [busy, setBusy] = useState(false);
  const reply = async (s: 'accepted' | 'declined') => { setBusy(true); await answer(b, s); setBusy(false); };
  const cu = customer(b.customerId);
  const p = price(b.rate, b.hours);
  const left = Math.max(0, b.createdAt + ACCEPT_WINDOW_H * 36e5 - now);
  const belowGate = cu.outings < profile.minOutings;

  return (
    <article className="enter card space-y-4 p-4">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display text-title leading-snug font-semibold text-ink">{ACTIVITIES[b.activity].label}, {hoursLabel(b.hours)}</p>
          <p className="text-sm text-muted">{span(b.startAt, b.hours)}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold text-teal tabular-nums">{inr(p.net)}</p>
          <p className="text-xs text-muted">at the meetup</p>
        </div>
      </header>
      <div className="flex items-center gap-3 border-t border-rule pt-4">
        <Avatar name={cu.name} tint="var(--color-deep)" src={cu.photo} size="size-11" />
        <div className="min-w-0 text-sm">
          <p className="flex items-center gap-2 text-base font-semibold text-ink">{cu.name}<Stars value={cu.rating} /></p>
          <p className="text-muted">{cu.outings} completed {cu.outings === 1 ? 'outing' : 'outings'}, joined {cu.joinedDaysAgo === 0 ? 'today' : `${cu.joinedDaysAgo} ${cu.joinedDaysAgo === 1 ? 'day' : 'days'} ago`}</p>
        </div>
      </div>
      <PlaceCard b={b} folded directions={false} />
      {(b.risk?.length || belowGate) && (
        <ul className="space-y-1 rounded-xl bg-marigold-50 p-3 text-sm text-marigold-ink">
          {b.risk?.map(r => <li key={r} className="flex gap-2"><Icon name="flag" className="mt-0.5 size-4 shrink-0" />{r}</li>)}
          {belowGate && <li className="flex gap-2"><Icon name="flag" className="mt-0.5 size-4 shrink-0" />Below your minimum of {profile.minOutings} completed outings.</li>}
        </ul>
      )}
      <footer>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => reply('accepted')}>Accept</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => reply('declined')}>Decline</button>
        </div>
        <p className="mt-3 flex items-center justify-between gap-3 text-sm text-muted">
          <span className="flex items-center gap-1.5 tabular-nums"><Icon name="clock" className="size-4" />{Math.floor(left / 36e5)} h {Math.floor((left % 36e5) / 6e4)} min left to answer</span>
          <Link href={`/outings/${b.id}?as=companion`} transitionTypes={['nav-forward']} className="link inline-flex min-h-11 items-center">Details</Link>
        </p>
      </footer>
    </article>
  );
}
