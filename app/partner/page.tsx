'use client';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, customer, venue } from '@/lib/data';
import { inr, span, when } from '@/lib/format';
import { lapsed, price } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';
import { RequestCard } from './request-card';

const IST = 5.5 * 36e5;
const dayOf = (ts: number) => Math.floor((ts + IST) / 864e5);

export default function Dashboard() {
  const { bookings, live, companionLive, me: ids } = useDemo();
  const now = useNow();
  const me = companion(ids.companion)!;
  const mine = bookings.filter(b => b.companionId === ids.companion);
  if (live && !companionLive) return <GetApproved />;

  const today = mine.filter(b => b.status === 'checked_in' || (b.status === 'accepted' && dayOf(b.startAt) <= dayOf(now))).sort((a, b) => a.startAt - b.startAt);
  const upcoming = mine.filter(b => b.status === 'accepted' && dayOf(b.startAt) > dayOf(now)).sort((a, b) => a.startAt - b.startAt);
  const pending = mine.filter(b => b.status === 'requested' && !lapsed(b, now)).sort((a, b) => a.createdAt - b.createdAt);
  const done = mine.filter(b => b.status === 'paid_out' || b.status === 'completed');
  const week = done.filter(b => now - b.startAt < 7 * 864e5).reduce((t, b) => t + price(b.rate, b.hours).net, 0);

  return (
    <div className="wrap space-y-8 pt-5 pb-8">
      <h1 className="sr-only">Dashboard</h1>
      <dl className="grid grid-cols-3 border-b border-rule pb-5">
        {[['Earned this week', inr(week)], ['Rating', me.rating ? me.rating.toFixed(1) : 'New'], ['Outings done', String(Math.max(me.outings, done.length))]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end"><dt className="text-xs text-muted">{k}</dt><dd className="font-display text-2xl font-bold text-ink tabular-nums">{v}</dd></div>
        ))}
      </dl>

      {today.length > 0 && (
        <section>
          <h2 className="mb-3">Today</h2>
          <ul className="space-y-3">
            {today.map(b => (
              <li key={b.id} className="card p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{ACTIVITIES[b.activity].label} with {customer(b.customerId).name}</p>
                    <p className="mt-0.5 text-sm text-muted">{span(b.startAt, b.hours)}<br />{venue(b.venueId).name}</p>
                  </div>
                  <StatusChip status={b.status} />
                </div>
                <Link href={`/outings/${b.id}?as=companion`} transitionTypes={['nav-forward']} className="btn-primary mt-4 w-full">{b.status === 'checked_in' ? 'Open outing' : 'Enter start code'}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-baseline justify-between"><h2>New requests</h2>{pending.length > 2 && <Link href="/partner/requests" className="link text-sm">See all {pending.length}</Link>}</div>
        {pending.length === 0 ? <Empty icon="check" title="You’re all caught up">New requests show here. You have 6 hours to answer each one.</Empty> : <div className="space-y-4">{pending.slice(0, 2).map(b => <RequestCard key={b.id} b={b} />)}</div>}
      </section>

      {upcoming.length > 0 && (
        <section>
          <h2 className="mb-1">Coming up</h2>
          <ul className="divide-y divide-rule">
            {upcoming.map(b => (
              <li key={b.id}><Link href={`/outings/${b.id}?as=companion`} transitionTypes={['nav-forward']} className="-mx-(--gutter) flex items-center justify-between gap-4 px-(--gutter) py-3.5 hover:bg-paper-2 active:bg-paper-2">
                <span><span className="block font-semibold text-ink">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}</span><span className="text-sm text-muted">{when(b.startAt)}</span></span>
                <span className="font-semibold text-ink tabular-nums">{inr(price(b.rate, b.hours).net)}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Before approval: what is left to do, in order. Each step reads the real profile, so it ticks itself off. */
function GetApproved() {
  const { profile, media = [], me: ids } = useDemo();
  const mine = media.filter(p => p.owner === 'companion' && p.status !== 'rejected');
  const posts = mine.filter(p => p.kind === 'post').length;
  const steps: [label: string, note: string, done: boolean, tab: 'Posts' | 'Edit'][] = [
    ['Add your profile picture', 'A clear, recent photo of your face', mine.some(p => p.kind === 'avatar') || !!companion(ids.companion)?.photo, 'Posts'],
    ['Share 3 photos', posts ? `${posts} of 3 added` : 'Fully clothed, in normal settings', posts >= 3, 'Posts'],
    ['Write your bio', 'What you enjoy, and what you know well', profile.bio.trim().length > 0, 'Edit'],
    ['Choose activities and rates', 'You keep the full amount for now', Object.keys(profile.rates).length > 0, 'Edit'],
    ['Set your weekly hours', 'Requests come only inside these hours', profile.availability.some(Boolean), 'Edit'],
  ];
  const left = steps.filter(s => !s[2]).length;
  return (
    <div className="wrap pt-6 pb-8">
      <h1 className="text-display-s">{left ? 'Get your profile approved' : 'Your profile is with our team'}</h1>
      <p className="mt-2 text-ink-2">{left ? `${left === 1 ? 'One step' : `${left} steps`} left. Then our team reviews it, usually within 48 hours.` : 'Everything is in. We usually reply within 48 hours, and your profile then shows in Explore. You can keep editing it.'}</p>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-paper-3" aria-hidden="true"><div className="h-full origin-left rounded-full bg-teal transition-transform duration-(--dur-long) ease-out" style={{ transform: `scaleX(${(steps.length - left) / steps.length})` }} /></div>
      <ol className="mt-3 divide-y divide-rule">
        {steps.map(([label, note, done, tab]) => (
          <li key={label}>
            <Link href={`/partner/profile?tab=${tab}`} className="-mx-(--gutter) flex min-h-16 items-center gap-3 px-(--gutter) py-3 hover:bg-paper-2 active:bg-paper-2">
              <span className={`grid size-7 shrink-0 place-items-center rounded-full ${done ? 'bg-success text-accent-ink' : 'ring-2 ring-edge ring-inset'}`}>{done && <Icon name="check" className="pop size-4" />}</span>
              <span className="min-w-0 flex-1"><span className={`block font-semibold ${done ? 'text-muted' : 'text-ink'}`}>{label}<span className="sr-only">{done ? ', done' : ', to do'}</span></span>{!done && <span className="text-sm text-muted">{note}</span>}</span>
              {!done && <Icon name="arrow" className="size-4 text-muted" />}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
