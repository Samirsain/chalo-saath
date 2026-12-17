'use client';
import Link from 'next/link';
import { Badge, Empty } from '@/components/ui';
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
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl">Earnings</h1>
        <p className="mt-1 text-sm text-muted">Customers pay you in person at the meetup, by UPI QR or cash, after the start code. Only the price shown in the app, never in advance. No fees for now.</p>
      </div>

      <dl className="card grid grid-cols-2 divide-x divide-rule">
        {([['From outings done', sum(done)], ['Due at upcoming meetups', sum(upcoming)]] as const).map(([k, v]) => (
          <div key={k} className="p-4">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className="mt-1 font-display text-xl font-bold text-ink tabular-nums">{inr(v)}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="mb-3 text-xl">Upcoming</h2>
        {upcoming.length === 0 ? <Empty icon="clock" title="No upcoming outings">Accepted outings show here with the amount to collect.</Empty> : (
          <ul className="card divide-y divide-rule">
            {upcoming.map(b => <Row key={b.id} b={b}><Badge tone="teal" icon="clock">Collect at the meetup</Badge></Row>)}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl">Done</h2>
        {done.length === 0 ? <Empty icon="wallet" title="No outings yet" /> : (
          <ul className="card divide-y divide-rule">
            {done.map(b => <Row key={b.id} b={b}><Badge icon="check">Paid at the meetup</Badge></Row>)}
          </ul>
        )}
      </section>

      <p className="text-sm text-muted">Keep your own record of what you receive for your income tax return.</p>
    </div>
  );
}

function Row({ b, children }: { b: Booking; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-4 p-4">
      <Link href={`/outings/${b.id}?as=companion`} className="min-w-0 flex-1 hover:text-teal">
        <span className="block font-semibold text-ink">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}</span>
        <span className="block text-sm text-muted">{when(b.startAt)}, {b.hours} h × {inr(b.rate)}</span>
        <span className="mt-2 block">{children}</span>
      </Link>
      <span className="font-display text-lg font-semibold text-ink tabular-nums">{inr(amount(b))}</span>
    </li>
  );
}
