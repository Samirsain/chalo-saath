'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { TabPanel, Tabs } from '@/components/tabs';
import { Empty, PageHead, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, venue, type Booking } from '@/lib/data';
import { span } from '@/lib/format';
import { lapsed } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';

const TABS = ['Upcoming', 'Past', 'Cancelled'] as const;
type Tab = (typeof TABS)[number];
const tabOf = (b: Booking, now: number): Tab =>
  lapsed(b, now) ? 'Cancelled' : ['requested', 'accepted', 'checked_in'].includes(b.status) ? 'Upcoming' : ['completed', 'reported', 'paid_out'].includes(b.status) ? 'Past' : 'Cancelled';

export function OutingList() {
  const { bookings, me } = useDemo();
  const now = useNow();
  const [tab, setTab] = useState<Tab>('Upcoming');
  const all = bookings.filter(b => b.customerId === me.customer);
  const list = all.filter(b => tabOf(b, now) === tab).sort((a, b) => (tab === 'Upcoming' ? a.startAt - b.startAt : b.startAt - a.startAt));

  return (
    <div className="pt-6 pb-8">
      <div className="px-(--gutter)"><PageHead title="My outings" /></div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="My outings" count={{ Upcoming: all.filter(b => tabOf(b, now) === 'Upcoming').length }} />
      <TabPanel key={tab} tab={tab} className="px-(--gutter)">
        {list.length === 0 ? (
          <div className="pt-5">
            <Empty icon="calendar" art="/images/outings-empty.webp" title={tab === 'Upcoming' ? 'No outings planned yet' : `No ${tab.toLowerCase()} outings`}>
              {tab === 'Upcoming' && <><p>Chai, a city walk, or a plus-one for that wedding. Pick an activity to get started.</p><Link href="/explore" className="btn-primary mt-4">Find a companion</Link></>}
            </Empty>
          </div>
        ) : (
          <ul className="divide-y divide-rule">
            {list.map(b => {
              const a = ACTIVITIES[b.activity];
              return (
                <li key={b.id}>
                  <Link href={`/outings/${b.id}`} transitionTypes={['nav-forward']} className="-mx-(--gutter) flex items-start gap-3 px-(--gutter) py-4 hover:bg-paper-2 active:bg-paper-2">
                    {a.art && <Image src={a.art} alt="" width={160} height={120} className="h-16 w-20 shrink-0 rounded-lg object-cover" />}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-pretty text-ink">{a.label} with {companion(b.companionId)?.name ?? 'your companion'}</span>
                      <span className="block text-sm text-muted">{span(b.startAt, b.hours)}</span>
                      <span className="block truncate text-sm text-muted">{venue(b.venueId).name}</span>
                      <span className="mt-1.5 block"><StatusChip status={b.status} lapsed={lapsed(b, now)} /></span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </TabPanel>
    </div>
  );
}
