'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Badge, Stars } from '@/components/ui';
import { ACTIVITIES, customer, venue, type Booking } from '@/lib/data';
import { hoursLabel, inr, span } from '@/lib/format';
import { ACCEPT_WINDOW_H, price } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';

function answer(b: Booking, status: 'accepted' | 'declined') {
  update(s => ({
    bookings: s.bookings.map(x => (x.id === b.id ? { ...x, status, ...(status === 'declined' ? { refund: 100 } : {}) } : x)),
    messages: [...s.messages, { id: uid('m'), bookingId: b.id, from: 'system', body: status === 'accepted' ? 'Accepted. Chat and calls are open until 24 hours after the outing.' : 'Declined. The customer gets a full refund.', at: Date.now() }],
  }));
}

/** What a companion sees before accepting: who, what, where, when, and their net pay. */
export function RequestCard({ b }: { b: Booking }) {
  const now = useNow();
  const { profile } = useDemo();
  const cu = customer(b.customerId);
  const v = venue(b.venueId);
  const p = price(b.rate, b.hours);
  const left = Math.max(0, b.createdAt + ACCEPT_WINDOW_H * 36e5 - now);
  const belowGate = cu.outings < profile.minOutings;

  return (
    <article className="card space-y-4 p-5">
      <header className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <p className="font-display text-lg font-semibold text-ink">{ACTIVITIES[b.activity].label}, {hoursLabel(b.hours)}</p>
          <p className="text-sm text-muted">{span(b.startAt, b.hours)}, {v.name}, {v.area}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold text-teal tabular-nums">{inr(p.net)}</p>
          <p className="text-xs text-muted">you receive, after the {inr(p.fee)} fee</p>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-paper-2 p-3 text-sm">
        <span className="font-semibold text-ink">{cu.name}</span>
        <Badge icon="id">{cu.verified}</Badge>
        <span className="text-muted">{cu.outings} completed {cu.outings === 1 ? 'outing' : 'outings'}</span>
        <Stars value={cu.rating} />
        <span className="text-muted">Joined {cu.joinedDaysAgo} {cu.joinedDaysAgo === 1 ? 'day' : 'days'} ago</span>
      </div>
      {(b.risk?.length || belowGate) && (
        <ul className="space-y-1 rounded-xl bg-marigold-50 p-3 text-sm text-marigold-ink">
          {b.risk?.map(r => <li key={r} className="flex gap-2"><Icon name="flag" className="mt-0.5 size-4 shrink-0" />{r}. Our team has reviewed this request.</li>)}
          {belowGate && <li className="flex gap-2"><Icon name="flag" className="mt-0.5 size-4 shrink-0" />Below your minimum of {profile.minOutings} completed outings.</li>}
        </ul>
      )}
      <footer className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={() => answer(b, 'accepted')}>Accept</button>
        <button className="btn-ghost" onClick={() => answer(b, 'declined')}>Decline</button>
        <Link href={`/outings/${b.id}?as=companion`} className="link ml-1 text-sm">Details</Link>
        <span className="ml-auto flex items-center gap-1 text-sm text-muted"><Icon name="clock" className="size-4" />Respond within {Math.floor(left / 36e5)} h {Math.floor((left % 36e5) / 6e4)} m, declining has no penalty</span>
      </footer>
    </article>
  );
}
