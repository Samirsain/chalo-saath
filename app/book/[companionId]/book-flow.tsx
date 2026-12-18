'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { WithCompanion } from '@/components/companion-loader';
import { Gate } from '@/components/gate';
import { Icon } from '@/components/icons';
import { Avatar, Badge } from '@/components/ui';
import { ACTIVITIES, VENUES, customer, type ActivityKey, type Companion } from '@/lib/data';
import { clock, hoursLabel, inr, span } from '@/lib/format';
import { ACCEPT_WINDOW_H, fmtHour, price, slotProblem } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';

const IST = 5.5 * 36e5;

/** The first day from tomorrow (up to a week) the companion is free, at their first free hour (8am at the earliest). */
function firstFree(c: Companion) {
  for (let i = 1; i <= 7; i++) {
    const d = new Date(Date.now() + IST + i * 864e5);
    const slot = c.availability[(d.getUTCDay() + 6) % 7];
    if (slot) return { date: d.toISOString().slice(0, 10), start: Math.max(slot[0], 8) * 60 };
  }
  return { date: new Date(Date.now() + IST + 864e5).toISOString().slice(0, 10), start: 10 * 60 };
}
const DAY_NAMES = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const TIMES = Array.from({ length: 27 }, (_, i) => 8 * 60 + i * 30); // 8:00..21:00

/** Sign in first, so nothing typed here is lost on the way to the sign-in screen. */
export function BookFlow({ id }: { id: string }) {
  return <Gate side="customer" next={`/book/${id}`}><WithCompanion id={id}>{c => <Form c={c} />}</WithCompanion></Gate>;
}

function Form({ c }: { c: Companion }) {
  const now = useNow();
  const router = useRouter();
  const { me, bookings, blocked, syncError } = useDemo();
  const [busy, setBusy] = useState(false);
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  const [activity, setActivity] = useState<ActivityKey>(acts[0][0]);
  const [first] = useState(() => firstFree(c));
  const [date, setDate] = useState(first.date);
  const [start, setStart] = useState(first.start);
  const [hours, setHours] = useState(2);
  const [venueId, setVenueId] = useState('');
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);

  const isEvent = activity === 'event';
  const rate = c.activities[activity]!;
  const [y, m, d] = date.split('-').map(Number);
  const startAt = Date.UTC(y, m - 1, d, Math.floor(start / 60), start % 60) - IST;
  const dayIdx = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const avail = c.availability[dayIdx];
  const availProblem = !avail
    ? `${c.name} isn’t available on ${DAY_NAMES[dayIdx]}.`
    : start / 60 < avail[0] || start / 60 + hours > avail[1] ? `${c.name} is usually available ${fmtHour(avail[0])} to ${fmtHour(avail[1])} on ${DAY_NAMES[dayIdx]}.` : null;
  const timeProblem = slotProblem(startAt, hours, isEvent, [8, 22]) ?? availProblem;
  const venues = VENUES.filter(v => v.city === c.city && (!c.venueIds || c.venueIds.includes(v.id)) && ACTIVITIES[activity].venueKinds.includes(v.kind));
  const venue = venues.find(v => v.id === venueId);
  const venueProblem = venue ? slotProblem(startAt, hours, isEvent, venue.hours) : 'Choose a venue.';
  const p = price(rate, hours);
  // Reasons this customer can't book at all, whatever they pick. The database checks the same rules.
  const closed = c.id === me.companion ? 'This is your own profile, so you can’t book it.'
    : bookings.some(b => b.companionId === c.id && blocked.includes(b.id)) ? `You blocked ${c.name}. Unblock them in Account, Settings to book again.`
    : c.paused ? `${c.name} isn’t taking bookings right now.`
    : customer(me.customer).outings < (c.minOutings ?? 0) ? `${c.name} accepts customers with at least ${c.minOutings} completed ${c.minOutings === 1 ? 'outing' : 'outings'}.` : null;
  const ready = !closed && !timeProblem && !venueProblem && agree;

  async function send() {
    setTried(true);
    if (!ready) return;
    const id = uid('b');
    setBusy(true);
    const ok = await update(s => ({
      bookings: [{ id, customerId: me.customer, companionId: c.id, activity, venueId, startAt, hours, rate, status: 'requested', startCode: String(1000 + Math.floor(Math.random() * 9000)), createdAt: Date.now() }, ...s.bookings],
      messages: [...s.messages, { id: uid('m'), bookingId: id, from: 'system', body: `Request sent. ${c.name} has ${ACCEPT_WINDOW_H} hours to accept. Nothing is paid now: pay ${inr(p.total)} in person at the meetup.`, at: Date.now() }],
    }));
    if (!ok) return setBusy(false); // the reason shows above the button, and everything stays filled in
    router.push(`/outings/${id}`, { transitionTypes: ['nav-forward'] });
  }

  return (
    <div className="wrap pt-2 pb-12">
      <Link href={`/c/${c.id}`} transitionTypes={['nav-back']} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal"><Icon name="arrow" className="size-4 rotate-180" />{c.name}</Link>
      <div className="mt-1 mb-2 flex items-center gap-3">
        <Avatar name={c.name} tint={c.tint} src={c.photo} size="size-14" face={c.id} />
        <h1 className="text-display-s">Book an outing with {c.name}</h1>
      </div>

      {closed && <p role="alert" className="mt-4 rounded-lg bg-marigold-50 p-4 text-marigold-ink">{closed} <Link className="link" href="/explore">Find another companion</Link></p>}

      <div>
        <div className="divide-y divide-rule">
          <Step n={1} title="Activity">
            <div className="grid gap-2">
              {acts.map(([k, r]) => (
                <label key={k} className={`flex cursor-pointer items-center min-h-14 gap-3 rounded-xl border px-4 py-2.5 transition-colors duration-(--dur-short) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${activity === k ? 'border-teal bg-teal-50' : 'border-rule bg-surface hover:border-edge'}`}>
                  <input type="radio" name="activity" className="sr-only" checked={activity === k} onChange={() => { setActivity(k); setVenueId(''); if (k !== 'event' && hours > 4) setHours(4); }} />
                  <Icon name={k} className="size-6 shrink-0 text-teal" />
                  <span className="flex-1 font-semibold text-ink">{ACTIVITIES[k].label}</span><span className="text-sm text-ink-2 tabular-nums">{inr(r)}/hr</span>
                </label>
              ))}
            </div>
          </Step>

          <Step n={2} title="Date, time and duration">
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2"><span className="label">Date</span><input type="date" className="field" value={date} min={new Date(now + IST).toISOString().slice(0, 10)} max={new Date(now + IST + 30 * 864e5).toISOString().slice(0, 10)} onChange={e => e.target.value && setDate(e.target.value)} /></label>
              <label><span className="label">Start time</span>
                <select className="field" value={start} onChange={e => setStart(+e.target.value)}>
                  {TIMES.map(t => <option key={t} value={t}>{clock(Math.floor(t / 60), t % 60)}</option>)}
                </select>
              </label>
              <label><span className="label">Duration</span>
                <select className="field" value={hours} onChange={e => setHours(+e.target.value)}>
                  {Array.from({ length: isEvent ? 8 : 4 }, (_, i) => i + 1).map(h => <option key={h} value={h}>{hoursLabel(h)}</option>)}
                </select>
              </label>
            </div>
            {timeProblem ? <p role="alert" className="enter mt-3 text-sm text-error">{timeProblem}</p> : <p key={startAt + hours} className="enter mt-3 flex items-center gap-1.5 text-sm font-semibold text-success"><Icon name="check" className="size-4" />{span(startAt, hours)} </p>}
          </Step>

          <Step n={3} title="Public venue">
            <p className="-mt-1 mb-3 text-sm text-muted">Only places our team has approved.</p>
            {venues.length === 0 && <p className="rounded-lg bg-paper-2 p-4 text-sm text-ink-2">{c.name} has no venue for this activity yet. Please choose another activity.</p>}
            <div className="space-y-2">
              {venues.map(v => {
                const prob = slotProblem(startAt, hours, isEvent, v.hours);
                return (
                  <label key={v.id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-(--dur-short) ${prob ? 'cursor-not-allowed border-rule bg-paper-2' : venueId === v.id ? 'cursor-pointer border-teal bg-teal-50' : 'cursor-pointer border-rule bg-surface hover:border-edge'}`}>
                    <input type="radio" name="venue" className="size-5 shrink-0" disabled={!!prob} checked={venueId === v.id} onChange={() => setVenueId(v.id)} />
                    <span className="flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">{v.name}{v.partner && <Badge tone="marigold" icon="shield">Safe Venue partner</Badge>}</span>
                      <span className="block text-sm text-muted">{v.kind}, {v.area}. {fmtHour(v.hours[0])} to {fmtHour(v.hours[1])}</span>
                      {prob && <span className="block text-sm text-ink-2">{prob}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </Step>

          <Step n={4} title="Check and send">
            <label className="flex cursor-pointer gap-3 rounded-xl bg-teal-50 p-4 text-sm text-ink">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={agree} onChange={e => setAgree(e.target.checked)} />
              <span>I understand this outing is public and platonic, stays at the venue above, and that requests for anything else end my account.</span>
            </label>
            {tried && !agree && <p role="alert" className="mt-2 text-sm text-error">Please confirm the outing rules.</p>}
            <p className="mt-4 flex items-start gap-2 text-sm text-ink-2"><Icon name="wallet" className="mt-0.5 size-4 shrink-0 text-teal" />Pay {c.name} at the meetup, by UPI QR or cash, after the start code. Never in advance.</p>
          </Step>
        </div>

        <aside>
          <div className="space-y-4 border-t border-rule pt-6">
            <h2 className="text-title">Summary</h2>
            <dl className="space-y-1.5 text-sm">
              <Line k="Activity" v={ACTIVITIES[activity].label} />
              <Line k="When" v={timeProblem ? 'Not chosen yet' : span(startAt, hours)} />
              <Line k="Where" v={venue?.name ?? 'Not chosen yet'} />
            </dl>
            <dl className="space-y-1.5 border-t border-rule pt-4 text-sm">
              <Line k={`${inr(rate)} × ${hoursLabel(hours)}`} v={inr(p.subtotal)} />
              <Line k="Pay at the meetup" v={inr(p.total)} strong />
            </dl>
            <p className="text-xs text-muted">Cancel any time before the outing.</p>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-(--container) border-t border-rule bg-surface px-(--gutter) pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {tried && (!ready || (syncError && !busy)) && <p role="alert" className="enter mb-2 text-sm text-error">{closed ?? timeProblem ?? venueProblem ?? (agree ? syncError : 'Please confirm the outing rules.')}</p>}
        <button type="button" onClick={send} disabled={busy || !!closed} className="btn-primary min-h-12 w-full tabular-nums">{busy ? 'Sending…' : `Send request, ${inr(p.total)}`}</button>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="py-6" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="mb-3 flex items-baseline gap-2.5 text-title">
        <span className="text-marigold-ink tabular-nums" aria-hidden="true">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

function Line({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return <div className={`flex justify-between gap-4 ${strong ? 'text-base font-semibold text-ink' : ''}`}><dt className="text-muted">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>;
}
