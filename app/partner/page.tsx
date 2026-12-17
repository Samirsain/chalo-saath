'use client';
import Link from 'next/link';
import { Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, customer, venue } from '@/lib/data';
import { inr, span } from '@/lib/format';
import { price } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';
import { RequestCard } from './request-card';

const IST = 5.5 * 36e5;
const dayOf = (ts: number) => Math.floor((ts + IST) / 864e5);

export default function Dashboard() {
  const { bookings, me: ids } = useDemo();
  const me = companion(ids.companion)!;
  const mine = bookings.filter(b => b.companionId === ids.companion);
  const now = useNow();
  const today = mine.filter(b => (b.status === 'accepted' || b.status === 'checked_in') && dayOf(b.startAt) === dayOf(now));
  const upcoming = mine.filter(b => b.status === 'accepted' && dayOf(b.startAt) > dayOf(now)).sort((a, b) => a.startAt - b.startAt);
  const pending = mine.filter(b => b.status === 'requested');
  const week = mine.filter(b => (b.status === 'paid_out' || b.status === 'completed') && now - b.startAt < 7 * 864e5).reduce((t, b) => t + price(b.rate, b.hours).net, 0);

  return (
    <div className="space-y-8">
      <dl className="card grid grid-cols-2 divide-rule [&>div:nth-child(-n+2)]:border-b [&>div:nth-child(odd)]:border-r [&>div]:border-rule">
        {[
          ['Earned this week', inr(week)],
          ['Rating', `${me.rating.toFixed(1)} of 5`],
          ['Reliability', `${100 - me.cancelRate}%`],
          ['Completed outings', String(me.outings)],
        ].map(([k, v]) => (
          <div key={k} className="p-4"><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{v}</dd></div>
        ))}
      </dl>

      <section>
        <h2 className="mb-3 text-xl">Today</h2>
        {today.length === 0 ? <Empty icon="calendar" title="No outings today" /> : (
          <ul className="space-y-3">
            {today.map(b => (
              <li key={b.id}>
                <Link href={`/outings/${b.id}?as=companion`} className="card flex flex-wrap items-center gap-4 p-4 hover:shadow-lg">
                  <div className="flex-1">
                    <p className="font-semibold text-ink">{ACTIVITIES[b.activity].label} with {customer(b.customerId).name}</p>
                    <p className="text-sm text-muted">{span(b.startAt, b.hours)}, {venue(b.venueId).name}</p>
                  </div>
                  <StatusChip status={b.status} />
                  <span className="btn-primary min-h-10">Open, enter start code</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-xl">Pending requests</h2><Link href="/partner/requests" className="link text-sm">All requests</Link></div>
        {pending.length === 0 ? <Empty icon="check" title="You’re all caught up" /> : <div className="space-y-4">{pending.slice(0, 2).map(b => <RequestCard key={b.id} b={b} />)}</div>}
      </section>

      {upcoming.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Coming up</h2>
          <ul className="card divide-y divide-rule">
            {upcoming.map(b => (
              <li key={b.id}><Link href={`/outings/${b.id}?as=companion`} className="flex justify-between gap-4 p-4 hover:bg-teal-50/50"><span>{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}, {span(b.startAt, b.hours)}</span><span className="font-semibold text-teal">{inr(price(b.rate, b.hours).net)}</span></Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
