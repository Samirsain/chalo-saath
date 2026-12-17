'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Badge, Empty } from '@/components/ui';
import { ACTIVITIES, ME_COMPANION, customer, type Booking } from '@/lib/data';
import { inr, when } from '@/lib/format';
import { COMMISSION, price } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';

const net = (b: Booking) => price(b.rate, b.hours).net;
const releaseAt = (b: Booking) => b.startAt + b.hours * 36e5 + 864e5; // PRD: 24 hours after the outing ends
const sum = (l: Booking[]) => l.reduce((t, b) => t + net(b), 0);

const TAX_DOCS: [string, string][] = [
  ['Payout statement, November 2026', 'Sent to your email on 1 Dec'],
  ['Payout statement, December 2026', 'Ready on 1 Jan 2027'],
  ['Tax deduction certificate, Oct to Dec 2026', 'If tax is deducted from your payouts, the certificate appears here after the quarter'],
];

export default function Earnings() {
  const { bookings } = useDemo();
  const mine = bookings.filter(b => b.companionId === ME_COMPANION);
  const paid = mine.filter(b => b.status === 'paid_out').sort((a, b) => b.startAt - a.startAt);
  const pending = mine.filter(b => b.status === 'completed').sort((a, b) => a.startAt - b.startAt);
  const held = mine.filter(b => b.status === 'reported');
  const now = useNow();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl">Earnings</h1>
        <p className="mt-1 text-sm text-muted">You keep {100 - COMMISSION * 100}% of every booking. Money reaches you 24 hours after an outing ends, unless a report is open. Payouts go to your UPI ID, rohan••@okaxis.</p>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {([['Paid out', sum(paid), 'ok'], ['Pending', sum(pending), 'teal'], ['Held', sum(held), 'sos']] as const).map(([k, v, tone]) => (
          <div key={k} className="card p-3">
            <dt className="text-sm text-muted">{k}</dt>
            <dd className={`mt-1 font-display text-xl font-bold tabular-nums ${tone === 'sos' && v > 0 ? 'text-error' : 'text-ink'}`}>{inr(v)}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="mb-3 text-xl">Pending release</h2>
        {pending.length === 0 ? <Empty icon="clock" title="Nothing waiting">Completed outings show here for 24 hours before payout.</Empty> : (
          <ul className="card divide-y divide-rule">
            {pending.map(b => (
              <Row key={b.id} b={b}>
                <Badge tone="teal" icon="clock">{releaseAt(b) > now ? `Releases ${when(releaseAt(b))}` : 'Releasing now'}</Badge>
              </Row>
            ))}
          </ul>
        )}
      </section>

      {held.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Held</h2>
          <ul className="card divide-y divide-rule">
            {held.map(b => (
              <Row key={b.id} b={b}>
                <Badge tone="sos" icon="flag">Held</Badge>
                <p className="w-full text-sm text-error-700">{b.holdReason ?? 'A report on this outing is open.'} Our team decides within 7 days. If the report doesn’t hold up, the full amount is released.</p>
              </Row>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl">Paid out</h2>
        {paid.length === 0 ? <Empty icon="wallet" title="No payouts yet" /> : (
          <ul className="card divide-y divide-rule">
            {paid.map(b => (
              <Row key={b.id} b={b}><Badge icon="check">Paid {when(releaseAt(b)).split(',')[0]}</Badge></Row>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5">
        <h2 className="text-xl">Tax documents</h2>
        <p className="mt-1 mb-4 text-sm text-muted">Keep these for your income tax return. Statements list every payout, our fee and the GST on it.</p>
        <ul className="divide-y divide-rule">
          {TAX_DOCS.map(([doc, status]) => (
            <li key={doc} className="flex items-start gap-3 py-3">
              <Icon name="rupee" className="mt-0.5 size-5 shrink-0 text-teal" />
              <span><span className="block font-semibold text-ink">{doc}</span><span className="text-sm text-muted">{status}</span></span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Row({ b, children }: { b: Booking; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
      <Link href={`/outings/${b.id}?as=companion`} className="min-w-0 flex-1 hover:text-teal">
        <span className="block font-semibold text-ink">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}</span>
        <span className="text-sm text-muted">{when(b.startAt)}, {b.hours} h × {inr(b.rate)}, less {COMMISSION * 100}% fee</span>
      </Link>
      <span className="font-display text-lg font-semibold text-ink tabular-nums">{inr(net(b))}</span>
      {children}
    </li>
  );
}
