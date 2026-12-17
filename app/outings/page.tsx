'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, PageHead, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, venue, type Status } from '@/lib/data';
import { span } from '@/lib/format';
import { useDemo } from '@/lib/store';

const TABS: [string, Status[]][] = [
  ['Upcoming', ['requested', 'accepted', 'checked_in']],
  ['Past', ['completed', 'reported', 'paid_out']],
  ['Cancelled', ['declined', 'cancelled_customer', 'cancelled_companion', 'refunded']],
];

export default function Outings() {
  const { bookings, me } = useDemo();
  const [tab, setTab] = useState(0);
  const mine = bookings.filter(b => b.customerId === me.customer && TABS[tab][1].includes(b.status)).sort((a, b) => (tab === 0 ? a.startAt - b.startAt : b.startAt - a.startAt));

  return (
    <div className="wrap max-w-3xl py-10">
      <PageHead title="My outings" />
      <div role="tablist" className="mb-6 inline-flex rounded-full bg-surface p-1 ring-1 ring-rule">
        {TABS.map(([label], i) => (
          <button key={label} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === i ? 'bg-teal text-accent-ink' : 'text-ink hover:bg-teal-50'}`}>{label}</button>
        ))}
      </div>
      {mine.length === 0 ? (
        <Empty icon="calendar" art="/images/outings-empty.webp" title={tab === 0 ? 'No outings planned yet' : `No ${TABS[tab][0].toLowerCase()} outings`}>
          {tab === 0 && <p className="mb-3">Chai, a city walk, or a plus-one for that wedding. Pick an activity to get started.</p>}
          <Link href="/explore" className="btn-primary">Find a companion</Link>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {mine.map(b => {
            const a = ACTIVITIES[b.activity];
            return (
              <li key={b.id}>
                <Link href={`/outings/${b.id}`} className="card flex items-center gap-4 p-3 pr-4 transition-shadow hover:shadow-lg">
                  {a.art && <Image src={a.art} alt="" width={160} height={120} className="h-16 w-20 shrink-0 rounded-lg object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-pretty text-ink">{a.label} with {companion(b.companionId)!.name}</p>
                    <p className="text-sm text-muted">{span(b.startAt, b.hours)}<span className="line-clamp-1">{venue(b.venueId).name}</span></p>
                  </div>
                  <StatusChip status={b.status} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
