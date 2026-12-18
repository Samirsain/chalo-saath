'use client';
import Link from 'next/link';
import { Empty, PageHead } from '@/components/ui';
import { ACTIVITIES, customer, type Booking } from '@/lib/data';
import { inr, when } from '@/lib/format';
import { price } from '@/lib/rules';
import { useDemo } from '@/lib/store';

// Owner decision 2026-12-17: customers pay companions in person at the meetup, no platform fee, so this is a record, not a payout ledger.
const amount = (b: Booking) => price(b.rate, b.hours).total;
const sum = (l: Booking[]) => l.reduce((t, b) => t + amount(b), 0);
const DONE: Booking['status'][] = ['completed', 'paid_out'];

export default function Earnings() {
  const { bookings, me } = useDemo();
  const mine = bookings.filter(b => b.companionId === me.companion);
  const done = mine.filter(b => DONE.includes(b.status)).sort((a, b) => b.startAt - a.startAt);
  const upcoming = mine.filter(b => ['accepted', 'checked_in'].includes(b.status)).sort((a, b) => a.startAt - b.startAt);

  return (
    <div className="wrap space-y-8 pt-5 pb-8">
      <PageHead title="Earnings">Customers pay you at the meetup, by UPI QR or cash, after the start code. You keep the full amount for now.</PageHead>

      <dl className="grid grid-cols-2 border-y border-rule">
        {([['From outings done', sum(done)], ['Due at upcoming meetups', sum(upcoming)]] as const).map(([k, v]) => (
          <div key={k} className="py-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{inr(v)}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="mb-2">To collect</h2>
        {upcoming.length === 0 ? <Empty icon="clock" title="No upcoming outings">Accepted outings show here with the amount to collect.</Empty> : (
          <ul className="divide-y divide-rule">
            {upcoming.map(b => <Row key={b.id} b={b} />)}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2">Done</h2>
        {done.length === 0 ? <Empty icon="wallet" title="No outings yet" /> : (
          <ul className="divide-y divide-rule">
            {done.map(b => <Row key={b.id} b={b} />)}
          </ul>
        )}
      </section>

      <p className="text-sm text-muted">Keep your own record of what you receive for your income tax return.</p>
    </div>
  );
}

function Row({ b }: { b: Booking }) {
  return (
    <li>
      <Link href={`/outings/${b.id}?as=companion`} transitionTypes={['nav-forward']} className="-mx-(--gutter) flex items-center gap-4 px-(--gutter) py-3.5 hover:bg-paper-2 active:bg-paper-2">
        <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}</span>
        <span className="block text-sm text-muted">{when(b.startAt)}, {b.hours} h × {inr(b.rate)}</span>
        </span>
        <span className="font-semibold text-ink tabular-nums">{inr(amount(b))}</span>
      </Link>
    </li>
  );
}
