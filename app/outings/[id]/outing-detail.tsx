'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Chat, ReportForm, ShareLocation, SosButton } from '@/components/outing';
import { PlaceCard } from '@/components/place';
import { BACK, Scene, SHEET } from '@/components/scene';
import { Avatar, Empty, RuleNote, StatusChip } from '@/components/ui';
import { ACTIVITIES, companion, customer, placeLine, placeOf, type Booking, type Status } from '@/lib/data';
import { dayWord, hoursLabel, inr, timeOf, when } from '@/lib/format';
import { ACCEPT_WINDOW_H, lapsed, price, refundPercent } from '@/lib/rules';
import { startOuting } from '@/lib/live';
import { uid, update, useDemo, useNow } from '@/lib/store';

type Side = 'customer' | 'companion';
const STEPS: [Status, string][] = [['requested', 'Requested'], ['accepted', 'Accepted'], ['checked_in', 'Checked in'], ['completed', 'Completed']];

function setStatus(id: string, status: Status, extra: Partial<Booking> = {}, note?: string) {
  return update(s => ({
    bookings: s.bookings.map(b => (b.id === id ? { ...b, status, ...extra } : b)),
    messages: note ? [...s.messages, { id: uid('m'), bookingId: id, from: 'system', body: note, at: Date.now() }] : s.messages,
  }));
}

export function OutingDetail({ id }: { id: string }) {
  const asked: Side = useSearchParams().get('as') === 'companion' ? 'companion' : 'customer';
  const now = useNow();
  const { bookings, me, live: isLive } = useDemo();
  const b = bookings.find(x => x.id === id);
  // Signed in, your side comes from your account, never from the link.
  const side: Side = isLive && b ? (b.companionId === me.companion ? 'companion' : 'customer') : asked;
  const [reporting, setReporting] = useState(false);
  if (!b) return <div className="wrap py-16"><Empty icon="calendar" title="Outing not found">It may belong to another account. <Link className="link" href={me.customer ? '/outings' : '/partner'}>See your outings</Link></Empty></div>;

  const c = companion(b.companionId) ?? { name: 'Companion', tint: 'var(--color-teal)', photo: undefined, city: undefined };
  const cu = customer(b.customerId);
  const v = placeOf(b);
  const other = side === 'customer' ? c.name : cu.name;
  const p = price(b.rate, b.hours);
  const endAt = b.startAt + b.hours * 36e5;
  const live = b.status === 'accepted' || b.status === 'checked_in';
  const chatOpen = live || (b.status === 'completed' && now < endAt + 24 * 36e5);
  const expired = lapsed(b, now);
  const stepIdx = expired ? -1 : STEPS.findIndex(([s]) => s === b.status || (b.status === 'paid_out' && s === 'completed'));

  return (
    <div className={`${b.status === 'checked_in' ? 'pb-28' : 'pb-6'}`}>
      {/* When, who and where, then where the outing stands */}
      <Scene city={c.city} k={b.activity} thing className="h-68">
        <Link href={side === 'customer' ? '/outings' : '/partner'} transitionTypes={['nav-back']} className={BACK}>
          <Icon name="arrow" className="size-4 rotate-180" />{side === 'customer' ? 'My outings' : 'Dashboard'}
        </Link>
        <p className="absolute top-16 left-(--gutter) text-ink"><span className="block font-display text-display-s leading-tight font-bold tracking-display">{dayWord(b.startAt, now)}</span><span className="font-semibold">{timeOf(b.startAt)} to {timeOf(endAt)}</span></p>
      </Scene>
      <header className={`${SHEET} px-(--gutter) pt-5`}>
        <div className="flex items-center gap-3">
          <Avatar name={other} tint={side === 'customer' ? c.tint : 'var(--color-deep)'} src={side === 'customer' ? c.photo : cu.photo} size="size-14" face={side === 'customer' ? b.companionId : undefined} />
          <div className="min-w-0 flex-1">
            <h1 className="text-section leading-tight">{ACTIVITIES[b.activity].label} with {other}</h1>
            <p className="mt-1 text-sm text-muted">{when(b.startAt).split(',')[0]}, {placeLine(v)}</p>
          </div>
        </div>
        {stepIdx >= 0 ? (
          <ol className="mt-4 grid grid-cols-4 gap-1.5 text-xs" aria-label="Progress">
            {STEPS.map(([s, label], i) => (
              <li key={s} aria-current={i === stepIdx ? 'step' : undefined} className={i <= stepIdx ? 'font-semibold text-teal-700' : 'text-muted'}>
                <span className="mb-1.5 block h-1 overflow-hidden rounded-full bg-rule"><span className={`block h-full origin-left bg-teal transition-transform duration-(--dur-long) ease-out ${i <= stepIdx ? '' : 'scale-x-0'}`} /></span>{label}
              </li>
            ))}
          </ol>
        ) : <p className="mt-3"><StatusChip status={b.status} lapsed={expired} /></p>}
      </header>

      {reporting && <div className="px-(--gutter) pt-5"><ReportForm bookingId={b.id} by={side === 'customer' ? b.customerId : b.companionId} against={side === 'customer' ? b.companionId : b.customerId} onDone={() => setReporting(false)} /></div>}

      <StatePanel key={b.status} expired={expired} b={b} side={side} other={other} endAt={endAt} net={p.net} />

      {(live || (b.status === 'requested' && !expired)) && (
        <section className="px-(--gutter) pt-6" aria-labelledby="place">
          <h2 id="place" className="mb-3 text-title">Meeting place</h2>
          <PlaceCard b={b} />
        </section>
      )}

      <Chat bookingId={b.id} me={side} otherName={other} open={chatOpen} onReport={() => setReporting(true)} docked={b.status !== 'checked_in'} />

      <section className="card mx-(--gutter) my-3 p-4" aria-labelledby="details">
        <h2 id="details" className="text-title">Details</h2>
        <dl className="mt-2 divide-y divide-rule text-sm">
          <Row k="Place" v={v.name} />
          <Row k="Duration" v={hoursLabel(b.hours)} />
          <Row k="Pay at the meetup" v={inr(p.total)} />
          <Row k="Booking" v={b.id} />
        </dl>
        {!reporting && b.status !== 'reported' && <button type="button" className="mt-4 text-sm font-semibold text-error underline underline-offset-4 active:opacity-70" onClick={() => setReporting(true)}>Report a problem</button>}
      </section>
      <div className="px-(--gutter)"><RuleNote /></div>

      {b.status === 'checked_in' && <SosButton bookingId={b.id} by={side === 'customer' ? b.customerId : b.companionId} venueName={v.name} />}
    </div>
  );
}

function StatePanel({ b, side, other, endAt, net, expired }: { expired: boolean; b: Booking; side: Side; other: string; endAt: number; net: number }) {
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [halfDone, setHalfDone] = useState(false);
  const { live: isLive } = useDemo();
  const move = async (...a: Parameters<typeof setStatus>) => { setBusy(true); await setStatus(...a); setBusy(false); };
  const refund = refundPercent(b.startAt, now, side);

  if (expired) return (
    <Panel icon="clock" title={side === 'customer' ? `${other} didn’t answer in time` : 'This request has expired'}>
      <p>{side === 'customer' ? 'Requests close after 6 hours. Nothing was paid. Try another time, or another companion.' : 'It closed after 6 hours. It doesn’t count against you.'}</p>
      {side === 'customer' && <div className="flex flex-wrap gap-2"><Link href={`/book/${b.companionId}`} className="btn-primary">Ask again</Link><Link href="/explore" className="btn-ghost">Find another companion</Link></div>}
    </Panel>
  );

  switch (b.status) {
    case 'requested':
      return (
        <Panel icon="clock" title={side === 'customer' ? `Waiting for ${other} to accept` : `${other} wants to book you`}>
          <p>{side === 'customer' ? `${other} has until ${when(b.createdAt + ACCEPT_WINDOW_H * 36e5)} to accept. Nothing is paid until you meet.` : `Accept or decline by ${when(b.createdAt + ACCEPT_WINDOW_H * 36e5)}. Declining never counts against you.`}</p>
          <div className="flex flex-wrap gap-2">
            {side === 'companion' ? (
              <>
                <button className="btn-primary" disabled={busy} onClick={() => move(b.id, 'accepted', {}, 'Accepted. Chat is open until 24 hours after the outing.')}>Accept, earn {inr(net)}</button>
                <button className="btn-ghost" disabled={busy} onClick={() => move(b.id, 'declined', { refund: 100 }, 'Declined.')}>Decline</button>
              </>
            ) : (
              <button className="btn-ghost" disabled={busy} onClick={() => move(b.id, 'cancelled_customer', { refund: 100 }, 'Request cancelled.')}>Cancel request</button>
            )}
          </div>
        </Panel>
      );

    case 'accepted':
      return (
        <Panel icon="pin" title={`Meet at ${placeOf(b).name}`}>
          {side === 'customer' ? (
            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-teal-50 p-4">
              <div>
                <p className="text-sm text-ink">Your start code</p>
                <p className="font-display text-4xl font-bold tracking-[0.2em] text-teal-700 tabular-nums">{b.startCode || '····'}</p>
              </div>
              <p className="flex-1 text-sm text-muted">Show this when you meet. {other} enters it to start the outing. Never share it in chat.</p>
            </div>
          ) : (
            <form className="flex flex-wrap items-end gap-3 rounded-xl bg-teal-50 p-4" onSubmit={async e => {
              e.preventDefault();
              setBusy(true);
              const ok = isLive ? await startOuting(b.id, code) : code === b.startCode;
              setBusy(false);
              if (ok) return void setStatus(b.id, 'checked_in', {}, 'Start code confirmed. The outing has started.');
              setCodeErr(ok === null ? 'We couldn’t check the code. Check your connection and try again.' : 'That code doesn’t match. Ask to see it on their screen.');
            }}>
              <label className="block"><span className="label">Enter {other}’s 4-digit start code</span>
                <input inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} aria-invalid={!!codeErr} aria-describedby={codeErr ? 'code-err' : undefined} className="field min-h-12 w-40 text-center font-display text-2xl tracking-[0.3em]" value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setCodeErr(''); }} />
              </label>
              <button className="btn-primary min-h-12" disabled={busy || code.length !== 4}>{busy ? 'Checking…' : 'Start outing'}</button>
              {codeErr && <p id="code-err" role="alert" className="enter w-full text-sm text-error">{codeErr}</p>}
            </form>
          )}
          <ShareLocation venueName={placeOf(b).name} />
          <div className="border-t border-rule pt-4">
            {!confirmCancel ? (
              <button className="min-h-11 text-sm font-semibold text-muted underline underline-offset-4" onClick={() => setConfirmCancel(true)}>Cancel this outing</button>
            ) : (
              <div className="enter rounded-xl bg-paper-2 p-4 text-sm">
                <p className="font-semibold text-ink">{side === 'customer' ? 'Cancel this outing? Nothing has been paid.' : 'Cancel? It counts against your reliability score.'}</p>
                <div className="mt-3 flex gap-2">
                  <button className="btn-sos" disabled={busy} onClick={() => move(b.id, side === 'customer' ? 'cancelled_customer' : 'cancelled_companion', { refund }, `Cancelled by the ${side}.`)}>Yes, cancel</button>
                  <button className="btn-ghost" onClick={() => setConfirmCancel(false)}>Keep it</button>
                </div>
              </div>
            )}
          </div>
        </Panel>
      );

    case 'checked_in':
      return (
        <Panel icon="shield" title={`Outing in progress until ${when(endAt).split(', ')[1]}`}>
          {now >= b.startAt + (endAt - b.startAt) / 2 && !halfDone ? (
            <div className="enter rounded-xl bg-marigold-50 p-4" role="alert">
              <p className="font-semibold text-ink">All good?</p>
              <p className="text-sm text-muted">A quiet check at the half-way point. Only you see this.</p>
              <div className="mt-3 flex gap-2">
                <button className="btn-primary" onClick={() => setHalfDone(true)}>Yes, all good</button>
                <button className="btn-ghost" onClick={() => { setHalfDone(true); document.getElementById('sos')?.click(); }}>Not really</button>
              </div>
            </div>
          ) : null}
          <p className="text-sm text-muted">SOS stays at the bottom of the screen for the whole outing.{side === 'companion' ? ` ${other} pays you ${inr(net)} now, by UPI QR or cash.` : ` Pay ${other} ${inr(net)} now, by UPI QR or cash.`}</p>
          <ShareLocation venueName={placeOf(b).name} />
          <button className="btn-ghost w-full" disabled={busy} onClick={() => move(b.id, 'completed', {}, 'The outing ended. Chat stays open for 24 hours.')}>{now >= endAt ? 'Finish outing' : 'End the outing now'}</button>
        </Panel>
      );

    case 'completed':
      return <RatePanel b={b} side={side} other={other} />;

    case 'reported':
      return (
        <Panel icon="flag" title="Report received" tone="sos">
          <p>This booking is frozen{b.holdReason ? ` (${b.holdReason.replace('Report open: ', '')})` : ''}. Our trust team responds within 2 hours during booking hours (8am to 10pm). If you feel unsafe now, call <a className="link" href="tel:112">112</a>.</p>
        </Panel>
      );

    case 'paid_out':
      return <Panel icon="check" title="Done"><p>{side === 'customer' ? `Thanks for an outing with ${other}.` : `The customer paid you ${inr(net)} at the meetup.`}</p></Panel>;

    default:
      return (
        <Panel icon="block" title={b.status === 'declined' ? `${side === 'customer' ? other : 'You'} declined this request` : 'This outing was cancelled'}>
          <p>{side === 'customer' ? 'Nothing was paid, so there is nothing to refund.' : 'No payment for this booking.'}</p>
          {side === 'customer' && <Link href="/explore" className="btn-ghost">Find another companion</Link>}
        </Panel>
      );
  }
}

function RatePanel({ b, side, other }: { b: Booking; side: Side; other: string }) {
  const rated = side === 'customer' ? b.ratedByCustomer : b.ratedByCompanion;
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [unsafe, setUnsafe] = useState(false);
  const [err, setErr] = useState('');
  if (rated) return <Panel icon="star" title="Thanks for rating"><RateArt /><p>You gave {rated} stars. {side === 'customer' ? `It counts towards ${other}’s rating.` : 'It helps other companions decide.'}</p></Panel>;

  return (
    <Panel icon="star" title={`How was your outing with ${other}?`}>
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault();
        if (!stars) return setErr('Tap a star first.');
        setBusy(true);
        void update(s => ({
          bookings: s.bookings.map(x => x.id === b.id ? { ...x, [side === 'customer' ? 'ratedByCustomer' : 'ratedByCompanion']: stars } : x),
          reports: unsafe ? [{ id: uid('r'), bookingId: b.id, by: side === 'customer' ? b.customerId : b.companionId, against: side === 'customer' ? b.companionId : b.customerId, category: 'Felt unsafe (private)', detail: text, at: Date.now(), status: 'open' }, ...s.reports] : s.reports,
        })).finally(() => setBusy(false));
      }}>
        <fieldset>
          <legend className="label">Stars</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <button type="button" key={n} onClick={() => { setStars(n); setErr(''); }} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n <= stars}
                className="grid size-11 place-items-center rounded-lg hover:bg-marigold-50"><Icon key={String(n <= stars)} name="star" className={`size-8 ${n <= stars ? 'pop' : ''} ${n <= stars ? 'fill-marigold text-marigold-ink' : 'text-edge'}`} /></button>
            ))}
          </div>
        </fieldset>
        {err && <p role="alert" className="text-sm text-error">{err}</p>}
        <label className="flex cursor-pointer gap-3 rounded-xl bg-paper-2 p-4 text-sm">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={unsafe} onChange={e => setUnsafe(e.target.checked)} />
          <span><span className="font-semibold text-ink">I felt unsafe.</span> Private: only our trust team sees this, never {other}.</span>
        </label>
        {unsafe && <label className="enter block"><span className="label">What happened? (optional)</span>
          <textarea className="field min-h-20 py-2" value={text} maxLength={800} onChange={e => setText(e.target.value)} />
        </label>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Submit rating'}</button>
      </form>
    </Panel>
  );
}

function RateArt() {
  return <Image src="/images/rate-your-outing.webp" alt="Two empty chai cups beside a phone showing five stars and a check" width={600} height={600} sizes="176px" className="float-right ml-4 w-32 rounded-xl" />;
}

function Panel({ icon, title, tone = 'teal', children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; tone?: 'teal' | 'sos'; children: React.ReactNode }) {
  return (
    <section className="enter card mx-(--gutter) mt-5 space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-title">
        <Icon name={icon} className={`size-5 shrink-0 ${tone === 'sos' ? 'text-error' : 'text-teal'}`} />{title}
      </h2>
      <div className="flow-root space-y-3 text-sm text-ink-2">{children}</div>
    </section>
  );
}


function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold text-ink">{v}</dd></div>;
}
