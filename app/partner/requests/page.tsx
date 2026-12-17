'use client';
import Link from 'next/link';
import { Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, ME_COMPANION, customer } from '@/lib/data';
import { span } from '@/lib/format';
import { useDemo } from '@/lib/store';
import { RequestCard } from '../request-card';

export default function Requests() {
  const { bookings } = useDemo();
  const mine = bookings.filter(b => b.companionId === ME_COMPANION);
  const pending = mine.filter(b => b.status === 'requested').sort((a, b) => a.createdAt - b.createdAt);
  const answered = mine.filter(b => b.status === 'accepted' || b.status === 'declined').sort((a, b) => b.startAt - a.startAt);
  return (
    <div className="space-y-8">
      <section>
        <h1 className="mb-1 text-2xl">Requests</h1>
        <p className="mb-4 text-muted">You have 6 hours to answer each one. Accept only what suits you; declining never counts against you.</p>
        {pending.length === 0 ? <Empty icon="check" title="No pending requests" /> : <div className="space-y-4">{pending.map(b => <RequestCard key={b.id} b={b} />)}</div>}
      </section>
      {answered.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Answered</h2>
          <ul className="card divide-y divide-rule">
            {answered.map(b => (
              <li key={b.id}>
                <Link href={`/outings/${b.id}?as=companion`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-teal-50/50">
                  <span className="flex-1">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}, {span(b.startAt, b.hours)}</span>
                  <StatusChip status={b.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
