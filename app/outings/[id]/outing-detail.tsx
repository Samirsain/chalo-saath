'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { CallButton, Chat, ReportForm, SosButton } from '@/components/outing';
import { Avatar, Badge, Empty, RuleNote, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, customer, venue, type Booking, type Status } from '@/lib/data';
import { hoursLabel, inr, span, when } from '@/lib/format';
import { ACCEPT_WINDOW_H, checkMessage, price, refundPercent } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';

type Side = 'customer' | 'companion';
const STEPS: [Status, string][] = [['requested', 'Requested'], ['accepted', 'Accepted'], ['checked_in', 'Checked in'], ['completed', 'Completed']];
const TAGS = ['Punctual', 'Good conversation', 'Respectful', 'Knows the city', 'Helpful'];

function setStatus(id: string, status: Status, extra: Partial<Booking> = {}, note?: string) {
  update(s => ({
    bookings: s.bookings.map(b => (b.id === id ? { ...b, status, ...extra } : b)),
    messages: note ? [...s.messages, { id: uid('m'), bookingId: id, from: 'system', body: note, at: Date.now() }] : s.messages,
  }));
}

export function OutingDetail({ id, side }: { id: string; side: Side }) {
  const now = useNow();
  const { bookings } = useDemo();
  const b = bookings.find(x => x.id === id);
  const [reporting, setReporting] = useState(false);
  if (!b) return <div className="wrap py-16"><Empty icon="calendar" title="Outing not found">It may have been cleared by “Reset demo”. <Link className="link" href="/outings">See your outings</Link></Empty></div>;

  const c = companion(b.companionId)!;
  const cu = customer(b.customerId);
  const v = venue(b.venueId);
  const other = side === 'customer' ? c.name : cu.name;
  const p = price(b.rate, b.hours);
  const endAt = b.startAt + b.hours * 36e5;
  const live = b.status === 'accepted' || b.status === 'checked_in';
  const chatOpen = live || (b.status === 'completed' && now < endAt + 24 * 36e5);
  const stepIdx = STEPS.findIndex(([s]) => s === b.status);

  return (
    <div className={`pt-3 ${b.status === 'checked_in' ? 'pb-28' : 'pb-6'}`}>
      {/* Who, when and where, then where the outing stands */}
      <header className="px-(--gutter)">
        <Link href={side === 'customer' ? '/outings' : '/partner'} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal">
          <Icon name="arrow" className="size-4 rotate-180" />{side === 'customer' ? 'My outings' : 'Dashboard'}
        </Link>
        <div className="mt-2 flex items-start gap-3">
          <Avatar name={other} tint={side === 'customer' ? c.tint : 'var(--color-deep)'} size="size-12" />
          <div className="min-w-0 flex-1">
            <h1 className="text-section leading-tight">{ACTIVITIES[b.activity].label} with {other}</h1>
            <p className="mt-1 text-sm text-muted">{span(b.startAt, b.hours)}<br />{v.name}, {v.area}</p>
          </div>
        </div>
        {stepIdx >= 0 ? (
          <ol className="mt-4 grid grid-cols-4 gap-1.5 text-xs" aria-label="Progress">
            {STEPS.map(([s, label], i) => (
              <li key={s} aria-current={i === stepIdx ? 'step' : undefined} className={i <= stepIdx ? 'font-semibold text-teal-700' : 'text-muted'}>
                <span className={`mb-1.5 block h-1 rounded-full ${i <= stepIdx ? 'bg-teal' : 'bg-rule'}`} />{label}
              </li>
            ))}
          </ol>
        ) : <p className="mt-3"><StatusChip status={b.status} /></p>}
      </header>

      {reporting && <div className="px-(--gutter) pt-5"><ReportForm bookingId={b.id} by={side === 'customer' ? b.customerId : b.companionId} against={side === 'customer' ? b.companionId : b.customerId} onDone={() => setReporting(false)} /></div>}

      <StatePanel b={b} side={side} other={other} endAt={endAt} total={p.total} net={p.net} />

      <Chat bookingId={b.id} me={side} otherName={other} open={chatOpen} onReport={() => setReporting(true)} docked={b.status !== 'checked_in'}
        call={live ? <CallButton bookingId={b.id} otherName={other} onReport={() => setReporting(true)} /> : null} />

      <section className="border-t border-rule px-(--gutter) py-5" aria-labelledby="details">
        <h2 id="details" className="text-title">Details</h2>
        <dl className="mt-2 divide-y divide-rule text-sm">
          <Row k="Venue" v={`${v.name} (${v.kind})`} />
          <Row k="Duration" v={hoursLabel(b.hours)} />
          <Row k={side === 'customer' ? 'You paid' : 'You’ll receive'} v={inr(side === 'customer' ? p.total : p.net)} />
          <Row k="Booking" v={b.id} />
        </dl>
        {!reporting && b.status !== 'reported' && <button type="button" className="mt-4 text-sm font-semibold text-error underline underline-offset-4 active:opacity-70" onClick={() => setReporting(true)}>Report a problem</button>}
      </section>
      <div className="px-(--gutter)"><RuleNote /></div>

      {b.status === 'checked_in' && <SosButton bookingId={b.id} by={side === 'customer' ? b.customerId : b.companionId} venueName={v.name} />}
    </div>
  );
}

function StatePanel({ b, side, other, endAt, total, net }: { b: Booking; side: Side; other: string; endAt: number; total: number; net: number }) {
  const now = useNow();
  const [here, setHere] = useState(false);
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [halfway, setHalfway] = useState(false);
  const [sharing, setSharing] = useState(false);
  const refund = refundPercent(b.startAt, now, side);

  switch (b.status) {
    case 'requested':
      return (
        <Panel icon="clock" title={side === 'customer' ? `Waiting for ${other} to accept` : `${other} wants to book you`}>
          <p>{side === 'customer' ? `${other} has until ${when(b.createdAt + ACCEPT_WINDOW_H * 36e5)} to accept. If they decline or don’t answer, you get a full refund.` : `Accept or decline by ${when(b.createdAt + ACCEPT_WINDOW_H * 36e5)}. Declining never counts against you.`}</p>
          <div className="flex flex-wrap gap-2">
            {side === 'companion' ? (
              <>
                <button className="btn-primary" onClick={() => setStatus(b.id, 'accepted', {}, 'Accepted. Chat and calls are open until 24 hours after the outing.')}>Accept, earn {inr(net)}</button>
                <button className="btn-ghost" onClick={() => setStatus(b.id, 'declined', { refund: 100 }, 'Declined. The customer gets a full refund.')}>Decline</button>
              </>
            ) : (
              <>
                <button className="btn-ghost" onClick={() => setStatus(b.id, 'cancelled_customer', { refund: 100 }, 'Request cancelled before acceptance. Full refund.')}>Cancel request (full refund)</button>
                <Demo onClick={() => setStatus(b.id, 'accepted', {}, `${other} accepted. Chat and calls are open until 24 hours after the outing.`)}>{other} accepts</Demo>
                <Demo onClick={() => setStatus(b.id, 'declined', { refund: 100 }, `${other} declined. Your full ${inr(total)} is on its way back.`)}>{other} declines</Demo>
              </>
            )}
          </div>
        </Panel>
      );

    case 'accepted':
      return (
        <Panel icon="pin" title="Meeting at the venue">
          {side === 'customer' ? (
            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-teal-50 p-4">
              <div>
                <p className="text-sm text-ink">Your start code</p>
                <p className="font-display text-4xl font-bold tracking-[0.3em] text-teal tabular-nums">{b.startCode}</p>
              </div>
              <p className="flex-1 text-sm text-muted">Show this when you meet. {other} enters it to start the outing. Never share it in chat.</p>
            </div>
          ) : (
            <form className="flex flex-wrap items-end gap-3 rounded-xl bg-teal-50 p-4" onSubmit={e => {
              e.preventDefault();
              if (code !== b.startCode) return setCodeErr('That code doesn’t match. Ask to see it on their screen.');
              setStatus(b.id, 'checked_in', {}, 'Start code confirmed. The outing has started.');
            }}>
              <label className="block"><span className="label">Enter {other}’s 4-digit start code</span>
                <input inputMode="numeric" pattern="\d{4}" maxLength={4} className="field w-40 text-center font-display text-2xl tracking-[0.3em]" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setCodeErr(''); }} />
              </label>
              <button className="btn-primary" disabled={code.length !== 4}>Start outing</button>
              {codeErr && <p role="alert" className="w-full text-sm text-error">{codeErr}</p>}
              <p className="w-full text-xs text-muted">Prototype hint: the code is {b.startCode}.</p>
            </form>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn-ghost" disabled={here} onClick={() => setHere(true)}><Icon name="pin" className="size-4" />{here ? 'Checked in at the venue' : 'I’m at the venue'}</button>
            {here && <Badge icon="check">Location matches {venue(b.venueId).name}</Badge>}
            {side === 'customer' && <Demo onClick={() => setStatus(b.id, 'checked_in', {}, 'Start code confirmed. The outing has started.')}>{other} enters the code</Demo>}
          </div>
          <div className="border-t border-rule pt-4">
            {!confirmCancel ? (
              <button className="text-sm font-semibold text-muted underline underline-offset-4" onClick={() => setConfirmCancel(true)}>Cancel this outing</button>
            ) : (
              <div className="rounded-xl bg-paper-2 p-4 text-sm">
                <p className="font-semibold text-ink">{side === 'customer' ? `Cancel now and get ${refund}% back (${inr((total * refund) / 100)}).` : 'Cancel? The customer gets a full refund and it counts against your reliability score.'}</p>
                <div className="mt-3 flex gap-2">
                  <button className="btn-sos min-h-10" onClick={() => setStatus(b.id, side === 'customer' ? 'cancelled_customer' : 'cancelled_companion', { refund }, `Cancelled by the ${side}. Refund: ${refund}%.`)}>Yes, cancel</button>
                  <button className="btn-ghost min-h-10" onClick={() => setConfirmCancel(false)}>Keep it</button>
                </div>
              </div>
            )}
          </div>
        </Panel>
      );

    case 'checked_in':
      return (
        <Panel icon="shield" title={`Outing in progress until ${when(endAt).split(', ')[1]}`}>
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-teal-50 p-4">
            <span><span className="block font-semibold text-ink">Share live location</span><span className="text-sm text-muted">With your emergency contact and our safety team, until the outing ends.</span></span>
            <input type="checkbox" className="size-5 accent-teal" checked={sharing} onChange={e => setSharing(e.target.checked)} />
          </label>
          {halfway ? (
            <div className="rounded-xl border-2 border-marigold bg-marigold-50 p-4" role="alert">
              <p className="font-semibold text-ink">All good?</p>
              <p className="text-sm text-muted">A quiet check at the half-way point. No reply in 10 minutes and our safety team will call you.</p>
              <div className="mt-3 flex gap-2">
                <button className="btn-primary min-h-10" onClick={() => setHalfway(false)}>Yes, all good</button>
                <button className="btn-ghost min-h-10" onClick={() => { setHalfway(false); document.querySelector<HTMLButtonElement>('.btn-sos')?.click(); }}>Not really</button>
              </div>
            </div>
          ) : <Demo onClick={() => setHalfway(true)}>Half-way check arrives</Demo>}
          <p className="text-sm text-muted">The SOS button stays at the bottom of the screen for the whole outing. To extend, send a new request inside the app; the outing ends on time otherwise.</p>
          <Demo onClick={() => setStatus(b.id, 'completed', {}, 'The outing ended on time. Chat stays open for 24 hours.')}>Outing time ends</Demo>
        </Panel>
      );

    case 'completed':
      return <RatePanel b={b} side={side} other={other} net={net} />;

    case 'reported':
      return (
        <Panel icon="flag" title="Report received" tone="sos">
          <p>This booking is frozen and any payout is held{b.holdReason ? ` (${b.holdReason.replace('Report open: ', '')})` : ''}. Our trust team responds within 2 hours during booking hours (8am to 10pm). If you feel unsafe now, call <a className="link" href="tel:112">112</a>.</p>
        </Panel>
      );

    case 'paid_out':
      return <Panel icon="check" title="Done and paid out"><p>{side === 'customer' ? `Thanks for an outing with ${other}.` : `${inr(net)} was paid to your bank account.`}</p></Panel>;

    default:
      return (
        <Panel icon="block" title={b.status === 'declined' ? `${side === 'customer' ? other : 'You'} declined this request` : 'This outing was cancelled'}>
          <p>{side === 'customer' ? `Refund: ${b.refund ?? 100}% (${inr((total * (b.refund ?? 100)) / 100)}), back to your original payment method in 5 to 7 working days.` : 'No payout for this booking.'}</p>
          {side === 'customer' && <Link href="/explore" className="btn-ghost">Find another companion</Link>}
        </Panel>
      );
  }
}

function RatePanel({ b, side, other, net }: { b: Booking; side: Side; other: string; net: number }) {
  const rated = side === 'customer' ? b.ratedByCustomer : b.ratedByCompanion;
  const [stars, setStars] = useState(5);
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [unsafe, setUnsafe] = useState(false);
  const [err, setErr] = useState('');
  if (rated) return <Panel icon="star" title="Thanks for rating"><RateArt /><p>You gave {rated} stars. {side === 'customer' ? `${other} is paid 24 hours after the outing if no report is filed.` : `${inr(net)} is released to you 24 hours after the outing if no report is filed.`}</p></Panel>;

  return (
    <Panel icon="star" title={`How was your outing with ${other}?`}>
      <RateArt />
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault();
        const r = text.trim() ? checkMessage(text) : { action: 'send' as const };
        if (r.action === 'block') return setErr(r.reason);
        update(s => ({
          bookings: s.bookings.map(x => x.id === b.id ? { ...x, [side === 'customer' ? 'ratedByCustomer' : 'ratedByCompanion']: stars } : x),
          reports: unsafe ? [{ id: uid('r'), bookingId: b.id, by: side === 'customer' ? b.customerId : b.companionId, against: side === 'customer' ? b.companionId : b.customerId, category: 'Felt unsafe (private)', detail: text, at: Date.now(), status: 'open' }, ...s.reports] : s.reports,
        }));
      }}>
        <fieldset>
          <legend className="label">Stars</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <button type="button" key={n} onClick={() => setStars(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n <= stars}
                className="grid size-11 place-items-center rounded-lg hover:bg-marigold-50"><Icon name="star" className={`size-8 ${n <= stars ? 'fill-marigold text-marigold-ink' : 'text-edge'}`} /></button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">What stood out?</legend>
          <div className="flex flex-wrap gap-2">
            {TAGS.map(t => (
              <button type="button" key={t} aria-pressed={tags.includes(t)} onClick={() => setTags(x => x.includes(t) ? x.filter(y => y !== t) : [...x, t])}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${tags.includes(t) ? 'bg-teal text-accent-ink ring-teal' : 'bg-surface text-ink ring-rule'}`}>{t}</button>
            ))}
          </div>
        </fieldset>
        <label className="block"><span className="label">A short comment (optional, moderated before it shows)</span>
          <textarea className="field min-h-20 py-2" value={text} maxLength={300} onChange={e => { setText(e.target.value); setErr(''); }} />
        </label>
        {err && <p role="alert" className="text-sm text-error">{err}</p>}
        <label className="flex cursor-pointer gap-3 rounded-xl bg-paper-2 p-4 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-teal" checked={unsafe} onChange={e => setUnsafe(e.target.checked)} />
          <span><span className="font-semibold text-ink">I felt unsafe.</span> Private: only our trust team sees this, never {other}.</span>
        </label>
        <button className="btn-primary">Submit rating</button>
      </form>
    </Panel>
  );
}

function RateArt() {
  return <Image src="/images/rate-your-outing.webp" alt="Two empty chai cups beside a phone showing five stars and a check" width={600} height={600} sizes="176px" className="float-right ml-4 w-32 rounded-xl" />;
}

function Panel({ icon, title, tone = 'teal', children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; tone?: 'teal' | 'sos'; children: React.ReactNode }) {
  return (
    <section className="mt-5 space-y-3 border-t border-rule px-(--gutter) py-5">
      <h2 className="flex items-center gap-2 text-title">
        <Icon name={icon} className={`size-5 shrink-0 ${tone === 'sos' ? 'text-error' : 'text-teal'}`} />{title}
      </h2>
      <div className="flow-root space-y-3 text-sm text-ink-2">{children}</div>
    </section>
  );
}

/** Prototype-only control that stands in for the other person or the clock. */
function Demo({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-marigold px-4 text-sm font-semibold text-marigold-ink hover:bg-marigold-50">
      <span className="text-xs font-normal">Demo:</span>{children}
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold text-ink">{v}</dd></div>;
}
