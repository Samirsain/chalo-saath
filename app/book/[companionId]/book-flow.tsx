'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar, Badge, RuleNote } from '@/components/ui';
import { ACTIVITIES, ME_CUSTOMER, VENUES, type ActivityKey, type Companion } from '@/lib/data';
import { clock, hoursLabel, inr, span } from '@/lib/format';
import { ACCEPT_WINDOW_H, fmtHour, price, slotProblem } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';

const IST = 5.5 * 36e5;
const DAY_NAMES = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const TIMES = Array.from({ length: 27 }, (_, i) => 8 * 60 + i * 30); // 8:00..21:00

export function BookFlow({ c }: { c: Companion }) {
  const now = useNow();
  const router = useRouter();
  const { signedIn, verified } = useDemo();
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  const [activity, setActivity] = useState<ActivityKey>(acts[0][0]);
  const [date, setDate] = useState(() => new Date(Date.now() + IST + 864e5).toISOString().slice(0, 10));
  const [start, setStart] = useState(10 * 60);
  const [hours, setHours] = useState(2);
  const [venueId, setVenueId] = useState('');
  const [agree, setAgree] = useState(false);
  const [method, setMethod] = useState('UPI');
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
  const venues = VENUES.filter(v => v.city === c.city && ACTIVITIES[activity].venueKinds.includes(v.kind));
  const venue = venues.find(v => v.id === venueId);
  const venueProblem = venue ? slotProblem(startAt, hours, isEvent, venue.hours) : 'Choose a venue from the approved list.';
  const p = price(rate, hours);
  const ready = !timeProblem && !venueProblem && agree;

  function pay() {
    setTried(true);
    if (!ready) return;
    if (!signedIn || !verified) return router.push(`/signin?next=/book/${c.id}`);
    const id = uid('b');
    update(s => ({
      bookings: [{ id, customerId: ME_CUSTOMER, companionId: c.id, activity, venueId, startAt, hours, rate, status: 'requested', startCode: String(1000 + Math.floor(Math.random() * 9000)), createdAt: Date.now() }, ...s.bookings],
      messages: [...s.messages, { id: uid('m'), bookingId: id, from: 'system', body: `Request sent. ${c.name} has ${ACCEPT_WINDOW_H} hours to accept. Your ${inr(p.total)} is held safely until the outing is done.`, at: Date.now() }],
    }));
    router.push(`/outings/${id}`);
  }

  return (
    <div className="wrap pb-36 pt-8">
      <Link href={`/c/${c.id}`} className="link text-sm">← Back to {c.name}</Link>
      <div className="mt-3 mb-8 flex items-center gap-3">
        <Avatar name={c.name} tint={c.tint} size="size-12" />
        <h1 className="text-3xl">Book an outing with {c.name}</h1>
      </div>

      <div className="grid gap-8">
        <div className="space-y-6">
          <Step n={1} title="Activity">
            <div className="grid gap-3">
              {acts.map(([k, r]) => (
                <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${activity === k ? 'border-teal bg-teal-50' : 'border-rule bg-surface hover:border-teal/50'}`}>
                  <input type="radio" name="activity" className="sr-only" checked={activity === k} onChange={() => { setActivity(k); setVenueId(''); if (k !== 'event' && hours > 4) setHours(4); }} />
                  <span className="grid size-10 place-items-center rounded-lg bg-surface text-teal ring-1 ring-teal-100"><Icon name={k} /></span>
                  <span><span className="block font-semibold text-ink">{ACTIVITIES[k].label}</span><span className="text-sm text-muted">{inr(r)}/hr</span></span>
                </label>
              ))}
            </div>
          </Step>

          <Step n={2} title="Date, time and duration">
            <div className="grid gap-3">
              <label><span className="label">Date</span><input type="date" className="field" value={date} min={new Date(now + IST).toISOString().slice(0, 10)} max={new Date(now + IST + 30 * 864e5).toISOString().slice(0, 10)} onChange={e => e.target.value && setDate(e.target.value)} /></label>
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
            {timeProblem ? <p role="alert" className="mt-3 text-sm text-error">{timeProblem}</p> : <p className="mt-3 text-sm text-success">{span(startAt, hours)} works for {c.name}.</p>}
          </Step>

          <Step n={3} title="Approved public venue">
            <p className="-mt-1 mb-3 text-sm text-muted">Only venues our team has checked. Homes, hotels and typed-in addresses are never allowed.</p>
            <div className="space-y-2">
              {venues.map(v => {
                const prob = slotProblem(startAt, hours, isEvent, v.hours);
                return (
                  <label key={v.id} className={`flex items-center gap-3 rounded-xl border p-4 transition-colors ${prob ? 'cursor-not-allowed border-rule bg-paper-2 opacity-60' : venueId === v.id ? 'cursor-pointer border-teal bg-teal-50' : 'cursor-pointer border-rule bg-surface hover:border-teal/50'}`}>
                    <input type="radio" name="venue" className="size-4 accent-teal" disabled={!!prob} checked={venueId === v.id} onChange={() => setVenueId(v.id)} />
                    <span className="flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">{v.name}{v.partner && <Badge tone="marigold" icon="shield">Safe Venue partner</Badge>}</span>
                      <span className="block text-sm text-muted">{v.kind}, {v.area}, open for outings {fmtHour(v.hours[0])} to {fmtHour(v.hours[1])}</span>
                      {prob && <span className="block text-xs text-error">{prob}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted">Know a good public place that isn’t listed? Suggest it from your account; our team approves it before use.</p>
          </Step>

          <Step n={4} title="Check and pay">
            <label className="flex cursor-pointer gap-3 rounded-xl bg-teal-50 p-4 text-sm text-ink">
              <input type="checkbox" className="mt-0.5 size-4 accent-teal" checked={agree} onChange={e => setAgree(e.target.checked)} />
              <span>I understand this outing is public and platonic, stays at the venue above, and that requests for anything else end my account.</span>
            </label>
            {tried && !agree && <p role="alert" className="mt-2 text-sm text-error">Please confirm the outing rules.</p>}
            <fieldset className="mt-4">
              <legend className="label">Pay with</legend>
              <div className="flex flex-wrap gap-2">
                {['UPI', 'Card', 'Netbanking'].map(x => (
                  <label key={x} className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold ring-1 ${method === x ? 'bg-teal text-accent-ink ring-teal' : 'bg-surface text-ink ring-rule'}`}>
                    <input type="radio" name="method" className="sr-only" checked={method === x} onChange={() => setMethod(x)} />{x}
                  </label>
                ))}
              </div>
            </fieldset>
          </Step>
        </div>

        <aside className="">
          <div className="card space-y-4 p-5">
            <h2 className="text-lg">Summary</h2>
            <dl className="space-y-1.5 text-sm">
              <Line k="Activity" v={ACTIVITIES[activity].label} />
              <Line k="When" v={timeProblem ? 'Not chosen yet' : span(startAt, hours)} />
              <Line k="Where" v={venue?.name ?? 'Not chosen yet'} />
            </dl>
            <dl className="space-y-1.5 border-t border-rule pt-4 text-sm">
              <Line k={`${inr(rate)} × ${hoursLabel(hours)}`} v={inr(p.subtotal)} />
              <Line k="GST on platform fee" v={inr(p.gst)} />
              <Line k="Total, held until the outing" v={inr(p.total)} strong />
            </dl>
            <p className="text-xs text-muted">Cancel more than 24 hours before for a full refund, 2 to 24 hours for 50%, under 2 hours for none. If {c.name} declines or cancels, you get everything back.</p>
            <RuleNote />
            <button onClick={pay} className="btn-primary hidden w-full">Pay {inr(p.total)} by {method}</button>
            {tried && !ready && <p role="alert" className="hidden text-sm text-error">{timeProblem ?? venueProblem ?? 'Please confirm the outing rules.'}</p>}
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-(--container) border-t border-rule bg-surface p-3">
        {tried && !ready && <p role="alert" className="mb-2 text-center text-sm text-error">{timeProblem ?? venueProblem ?? 'Please confirm the outing rules.'}</p>}
        <button onClick={pay} className="btn-primary w-full">Pay {inr(p.total)} by {method}</button>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="mb-4 flex items-center gap-3 text-xl">
        <span className="grid size-8 place-items-center rounded-full bg-teal font-display text-sm text-accent-ink">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

function Line({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return <div className={`flex justify-between gap-4 ${strong ? 'text-base font-semibold text-ink' : ''}`}><dt className="text-muted">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>;
}
