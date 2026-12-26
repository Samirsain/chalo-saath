'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { WithCompanion } from '@/components/companion-loader';
import { Gate, Skeleton } from '@/components/gate';
import { Icon } from '@/components/icons';
import { PlaceCard } from '@/components/place';
import { Avatar } from '@/components/ui';
import { ACTIVITIES, CITIES, customer, type ActivityKey, type Companion, type Spot } from '@/lib/data';
import { clock, dayParts, hoursLabel, inr, span } from '@/lib/format';
import { ACCEPT_WINDOW_H, checkMessage, istDay, placeProblem, price, slotProblem, startHours, weekday } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';
import { suggestedPlaces, Where } from './where';

const STEPS = ['Plan', 'Place', 'Send'];
const DAYS_AHEAD = 30;

/** Sign in first, so nothing typed here is lost on the way to the sign-in screen. */
export function BookFlow({ id }: { id: string }) {
  return <Suspense fallback={<Skeleton />}><Gate side="customer" next={`/book/${id}`}><WithCompanion id={id}>{c => <Form c={c} />}</WithCompanion></Gate></Suspense>;
}

/** Three short steps: what and when, where, then check and send. Only days and hours that can really be booked are offered. */
function Form({ c }: { c: Companion }) {
  const now = useNow();
  const router = useRouter();
  const asked = Number(useSearchParams().get('step')) || 1; // the step lives in the address, so the phone's Back button goes one step back
  const { me, city, bookings, blocked, syncError } = useDemo();
  const [busy, setBusy] = useState(false);
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  const [activity, setActivity] = useState<ActivityKey>(acts[0][0]);
  const [wantDay, setDay] = useState(0);
  const [wantHours, setHours] = useState(2);
  const [wantStart, setStart] = useState(0);
  const [spot, setSpot] = useState<Spot>();
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(0); // the step whose button was pressed too early

  // What can be booked. A choice that no longer fits falls back to the nearest one that does.
  const longest = activity === 'event' ? 8 : 4;
  const free = (day: number) => c.availability[weekday(day)];
  const days = Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => istDay(now) + i * 864e5).filter(d => startHours(free(d), 1, d, now).length);
  const day = days.includes(wantDay) ? wantDay : days.find(d => d > now && startHours(free(d), wantHours, d, now).length) ?? days[0]; // from tomorrow, so the companion has time to answer
  const lengths = day === undefined ? [] : Array.from({ length: longest }, (_, i) => i + 1).filter(h => startHours(free(day), h, day, now).length);
  const hours = lengths.includes(wantHours) ? wantHours : lengths.at(-1) ?? 1;
  const starts = day === undefined ? [] : startHours(free(day), hours, day, now);
  const start = starts.includes(wantStart) ? wantStart : starts[0];
  const startAt = day === undefined ? 0 : day + start * 36e5;

  const rate = c.activities[activity]!;
  const p = price(rate, hours);
  const venue = spot?.venueId ? suggestedPlaces(c, activity).find(v => v.id === spot.venueId) : undefined;
  const checked = checkMessage(note);
  const noteProblem = checked.action === 'block' ? checked.reason : null;
  const spotProblem = !spot ? 'Pick a place first: search, or tap the map.'
    : spot.venueId ? (venue ? slotProblem(startAt, hours, activity === 'event', venue.hours, now) : 'Pick another place for this activity.')
    : placeProblem(spot.name, spot.kind);
  // Reasons this customer can't book at all, whatever they pick. The database checks the same rules.
  const closed = c.id === me.companion ? 'This is your own profile, so you can’t book it.'
    : bookings.some(b => b.companionId === c.id && blocked.includes(b.id)) ? `You blocked ${c.name}. Unblock them in Account, Settings to book again.`
    : c.city !== city ? `${c.name} is in ${CITIES[c.city].name}, and your city is ${city && CITIES[city] ? CITIES[city].name : 'not set'}. Change your city in Explore to book them.`
    : c.paused ? `${c.name} isn’t taking bookings right now.`
    : customer(me.customer).outings < (c.minOutings ?? 0) ? `${c.name} accepts customers with at least ${c.minOutings} completed ${c.minOutings === 1 ? 'outing' : 'outings'}.`
    : days.length === 0 ? `${c.name} has no free days in the next month.` : null;
  const step = closed ? 1 : Math.min(Math.max(asked, 1), spotProblem || noteProblem ? 2 : 3);

  const go = (n: number) => { setTried(0); window.history.pushState(null, '', `?step=${n}`); };
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);

  async function next() {
    setTried(step);
    if (step === 1) return go(2);
    if (step === 2) {
      if (!spotProblem && !noteProblem) return go(3);
      return document.getElementById(spotProblem ? 'place-name' : 'place-note')?.focus(); // its own message is next to it
    }
    if (!agree || !spot) return;
    const id = uid('b');
    setBusy(true);
    const ok = await update(s => ({
      bookings: [{ id, customerId: me.customer, companionId: c.id, activity, startAt, hours, rate, status: 'requested', startCode: String(1000 + Math.floor(Math.random() * 9000)), createdAt: Date.now(), note: note.trim() || undefined,
        ...(spot.venueId ? { venueId: spot.venueId } : { place: { name: spot.name.trim(), area: spot.area.slice(0, 120), at: spot.at } }) }, ...s.bookings],
      messages: [...s.messages, { id: uid('m'), bookingId: id, from: 'system', body: `Request sent. ${c.name} has ${ACCEPT_WINDOW_H} hours to accept. Nothing is paid now: pay ${inr(p.total)} in person at the meetup.`, at: Date.now() }],
    }));
    if (!ok) return setBusy(false); // the reason shows above the button, and everything stays filled in
    router.replace(`/outings/${id}`, { transitionTypes: ['nav-forward'] });
  }

  const back = '-ml-2.5 grid size-11 shrink-0 place-items-center rounded-full text-teal-700 hover:bg-paper-2';
  const error = step === 2 && tried === 2 ? (!spot || spot.venueId ? spotProblem : null) : step === 3 && tried === 3 ? (agree ? (busy ? null : syncError) : 'Tick the box above to send your request.') : null;
  return (
    <div className="wrap pt-2 pb-14">
      <div className="flex items-center gap-3">
        {step === 1
          ? <Link href={`/c/${c.id}`} transitionTypes={['nav-back']} aria-label={`Back to ${c.name}`} className={back}><Icon name="arrow" className="size-5 rotate-180" /></Link>
          : <button type="button" aria-label="Back" className={back} onClick={() => window.history.back()}><Icon name="arrow" className="size-5 rotate-180" /></button>}
        <ol className="grid flex-1 grid-cols-3 gap-1.5 text-xs" aria-label="Steps">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i + 1 === step ? 'step' : undefined} className={i < step ? 'font-semibold text-teal-700' : 'text-muted'}>
              <span className="mb-1 block h-1 overflow-hidden rounded-full bg-rule"><span className={`block h-full origin-left bg-teal transition-transform duration-(--dur-long) ease-out ${i < step ? '' : 'scale-x-0'}`} /></span>{i + 1}. {label}
            </li>
          ))}
        </ol>
        <Avatar name={c.name} tint={c.tint} src={c.photo} size="size-10" face={c.id} />
      </div>
      <h1 ref={title} tabIndex={-1} className="mt-3 mb-3 max-w-none text-section outline-none">{step === 1 ? `Plan your outing with ${c.name}` : step === 2 ? 'Where will you meet?' : 'Check and send'}</h1>

      {closed && <p role="alert" className="mb-5 rounded-lg bg-marigold-50 p-4 text-marigold-ink">{closed} <Link className="link" href="/explore">Find another companion</Link></p>}

      <div key={step} className="enter">
        {step === 1 && (
          <div className="space-y-6">
            <Choices label="What would you like to do?" className="grid grid-cols-2 gap-2">
              {acts.map(([k, r]) => (
                <Choice key={k} name="activity" on={activity === k} pick={() => setActivity(k)} className="flex min-h-16 items-center gap-2.5 px-3 py-2">
                  <Icon name={k} className="size-6 shrink-0 text-teal" />
                  <span className="text-sm leading-tight"><span className="block font-semibold text-ink">{ACTIVITIES[k].short}</span><span className="text-muted tabular-nums">{inr(r)} an hour</span></span>
                </Choice>
              ))}
            </Choices>
            {day !== undefined && <>
              <Choices label={`Days ${c.name} is free`} className="-mx-(--gutter) flex gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]">
                {days.map(d => {
                  const [wd, n, mon] = dayParts(d), away = Math.round((d - istDay(now)) / 864e5);
                  return (
                    <Choice key={d} name="day" on={day === d} pick={() => setDay(d)} className="grid min-h-18 min-w-16 shrink-0 place-content-center px-2 text-center">
                      <span className="text-xs text-muted">{away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : wd}</span>
                      <span className="font-display text-lg leading-tight font-bold text-ink tabular-nums">{n}</span>
                      <span className="text-xs text-muted">{mon}</span>
                    </Choice>
                  );
                })}
              </Choices>
              <Choices label="For how long?" className="grid grid-cols-4 gap-2">
                {lengths.map(h => <Choice key={h} name="hours" on={hours === h} pick={() => setHours(h)} className="grid min-h-12 place-content-center text-sm font-semibold text-ink">{hoursLabel(h)}</Choice>)}
              </Choices>
              <Choices label="Start time" className="grid grid-cols-4 gap-2">
                {starts.map(h => <Choice key={h} name="start" on={start === h} pick={() => setStart(h)} className="grid min-h-12 place-content-center text-sm font-semibold text-ink tabular-nums">{clock(h)}</Choice>)}
              </Choices>
            </>}
          </div>
        )}

        {step === 2 && <Where {...{ c, activity, startAt, hours, spot, setSpot, note, setNote, noteProblem }} tried={tried === 2} />}

        {step === 3 && spot && (
          <div className="space-y-5">
            <dl className="divide-y divide-rule rounded-card border border-rule bg-surface px-3.5 text-sm">
              <Line k="What" v={`${ACTIVITIES[activity].label} with ${c.name}`} />
              <Line k="When" v={span(startAt, hours)} change={() => go(1)} />
              <Line k={`${inr(rate)} × ${hoursLabel(hours)}`} v={<span className="text-base tabular-nums">{inr(p.total)}</span>} />
            </dl>
            <div>
              <div className="mb-1 flex items-center justify-between"><h2 className="text-title">Meeting place</h2><button type="button" className="link min-h-11 text-sm font-semibold" onClick={() => go(2)}>Change</button></div>
              <PlaceCard b={{ venueId: spot.venueId, place: spot, note: note.trim() }} directions={false} />
              {!note.trim() && <button type="button" className="link mt-1 min-h-11 text-sm font-semibold" onClick={() => go(2)}>Add where exactly you will meet</button>}
            </div>
            <p className="flex items-start gap-2 text-sm text-ink-2"><Icon name="wallet" className="mt-0.5 size-4 shrink-0 text-teal" />Nothing to pay now. Pay {c.name} when you meet, by UPI QR or cash.</p>
            <label className="flex cursor-pointer gap-3 rounded-xl bg-teal-50 p-4 text-sm text-ink">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={agree} onChange={e => setAgree(e.target.checked)} />
              <span>This is a public place and a platonic outing. I know that asking for anything else ends my account.</span>
            </label>
          </div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-(--container) border-t border-rule bg-surface px-(--gutter) pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {error && <p role="alert" className="enter mb-2 text-sm text-error">{error}</p>}
        <div className="flex items-center gap-4">
          <p className="min-w-0 flex-1 leading-tight"><span className="block font-display text-lg font-bold text-ink tabular-nums">{inr(p.total)}</span><span className="block truncate text-xs text-muted">{day === undefined ? 'Pay when you meet' : `${dayParts(startAt).join(' ')}, ${clock(start)} to ${clock(start + hours)}`}</span></p>
          <button type="button" onClick={next} disabled={busy || !!closed} className="btn-primary min-h-12 px-6">{step === 1 ? 'Choose place' : step === 2 ? 'Continue' : busy ? 'Sending…' : 'Send request'}</button>
        </div>
      </div>
    </div>
  );
}

function Choices({ label, className, children }: { label: string; className: string; children: React.ReactNode }) {
  return <fieldset className="min-w-0"><legend className="label mb-2">{label}</legend><div className={className}>{children}</div></fieldset>;
}

function Choice({ name, on, pick, className, children }: { name: string; on: boolean; pick: () => void; className: string; children: React.ReactNode }) {
  return (
    <label className={`relative cursor-pointer rounded-xl border transition-[color,background-color,border-color,scale] duration-(--dur-short) active:scale-[0.97] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${on ? 'border-teal bg-teal-50 ring-1 ring-teal ring-inset' : 'border-rule bg-surface hover:border-edge'} ${className}`}>
      <input type="radio" name={name} className="absolute inset-0 -z-10 opacity-0" checked={on} onChange={pick} />{children}
    </label>
  );
}

function Line({ k, v, change }: { k: string; v: React.ReactNode; change?: () => void }) {
  return <div className="flex min-h-12 items-center justify-between gap-4 py-2"><dt className="shrink-0 text-muted">{k}</dt><dd className="flex items-center gap-3 text-right font-semibold text-ink">{v}{change && <button type="button" className="link min-h-11" onClick={change}>Change</button>}</dd></div>;
}
