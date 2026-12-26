'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Scene, ThingTile } from '@/components/scene';
import { TabPanel, Tabs } from '@/components/tabs';
import { Avatar, Empty, PageHead, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, placeOf, type Booking } from '@/lib/data';
import { dayWord, span, timeOf } from '@/lib/format';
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

  // The next outing gets a big card of its own: the day in words, the activity and the city.
  const next = tab === 'Upcoming' ? list.find(b => b.status !== 'requested') ?? list[0] : undefined;
  const rest = list.filter(b => b !== next);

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
          <ul className="space-y-2.5 pt-4">
            {next && <li className="enter"><NextOuting b={next} now={now} /></li>}
            {rest.map((b, i) => {
              const a = ACTIVITIES[b.activity];
              return (
                <li key={b.id} className="enter" style={{ animationDelay: `${Math.min(i + 1, 6) * 35}ms` }}>
                  <Link href={`/outings/${b.id}`} transitionTypes={['nav-forward']} className="card flex items-center gap-3.5 p-3 transition-[scale] duration-(--dur-short) ease-out active:scale-[0.98]">
                    <ThingTile k={b.activity} className={`size-24 rounded-2xl ${tab === 'Cancelled' ? 'opacity-60 grayscale' : ''}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-pretty text-ink">{a.label} with {companion(b.companionId)?.name ?? 'your companion'}</span>
                      <span className="block text-sm text-muted">{span(b.startAt, b.hours)}</span>
                      <span className="block truncate text-sm text-muted">{placeOf(b).name}</span>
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

/** The next outing as a scene you can open. The face travels on to the outing's own screen. */
function NextOuting({ b, now }: { b: Booking; now: number }) {
  const c = companion(b.companionId);
  return (
    <Link href={`/outings/${b.id}`} transitionTypes={['nav-forward']} className="card block overflow-hidden transition-[scale] duration-(--dur-short) ease-out active:scale-[0.98]">
      <Scene city={c?.city} k={b.activity} thing className="h-56">
        <p className="absolute top-4 left-4 text-ink"><span className="block font-display text-display-s leading-tight font-bold tracking-display">{dayWord(b.startAt, now)}</span><span className="font-semibold">{timeOf(b.startAt)} to {timeOf(b.startAt + b.hours * 36e5)}</span></p>
      </Scene>
      <span className="flex items-center gap-3.5 p-4">
        <Avatar name={c?.name ?? 'Companion'} tint={c?.tint ?? 'var(--color-teal)'} src={c?.photo} size="size-14" face={b.companionId} />
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-tight font-semibold text-pretty text-ink">{ACTIVITIES[b.activity].label} with {c?.name ?? 'your companion'}</span>
          <span className="mt-1 flex items-center gap-1 text-sm text-muted"><Icon name="pin" className="size-4 shrink-0 text-teal" /><span className="truncate">{placeOf(b).name}</span></span>
          <span className="mt-1.5 block"><StatusChip status={b.status} lapsed={lapsed(b, now)} /></span>
        </span>
      </span>
    </Link>
  );
}
