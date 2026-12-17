'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import type { Message } from '@/lib/data';
import { timeOf } from '@/lib/format';
import { CALL_CAP_MIN, callAllowed, checkMessage } from '@/lib/rules';
import { uid, update, useDemo, useNow } from '@/lib/store';

type Side = 'customer' | 'companion';
const REPLIES = ['Sounds good! 🙂', 'See you there.', 'Noted, thank you!', 'Perfect, I’ll be on time.'];
const isBlocked = (m: Message) => m.flagged?.startsWith('Blocked');

export const REPORT_CATEGORIES = ['Asked to move off the app', 'Asked to meet at a hotel, home or private place', 'Sexual or romantic request', 'Rude or harassing', 'Late or no-show', 'Felt unsafe', 'Something else'];

/** Booking chat: filters run before "sending", blocked text never reaches the other side (it is logged for the trust team). */
export function Chat({ bookingId, me, otherName, open, onReport, call, docked = true }: { bookingId: string; me: Side; otherName: string; open: boolean; onReport: () => void; call?: React.ReactNode; docked?: boolean }) {
  const { messages, blocked } = useDemo();
  const list = messages.filter(m => m.bookingId === bookingId && !isBlocked(m)).sort((a, b) => a.at - b.at);
  const [text, setText] = useState('');
  const [note, setNote] = useState<{ tone: 'error' | 'warn'; text: string } | null>(null);
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(list.length);
  // Follow new messages only; opening the screen never scrolls the page. Braces: newer browsers return a Promise here, which React would call as cleanup.
  useEffect(() => { if (list.length > seen.current) end.current?.scrollIntoView({ block: 'nearest' }); seen.current = list.length; }, [list.length]);
  const isOff = blocked.includes(bookingId);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const r = checkMessage(body);
    const msg: Message = { id: uid('m'), bookingId, from: me, body, at: Date.now(), flagged: r.action === 'send' ? undefined : `${r.action === 'block' ? 'Blocked' : 'Flagged'}: ${r.reason}` };
    update(s => ({ messages: [...s.messages, msg] }));
    if (r.action === 'block') return setNote({ tone: 'error', text: r.reason });
    setText('');
    setNote(r.action === 'flag' ? { tone: 'warn', text: r.reason } : null);
    if (me === 'customer') {
      setTyping(true);
      setTimeout(() => {
        setTyping(false);
        update(s => ({ messages: [...s.messages, { id: uid('m'), bookingId, from: 'companion', body: REPLIES[Math.floor(Math.random() * REPLIES.length)], at: Date.now() }] }));
      }, 1400);
    }
  }

  return (
    <section id="chat" className="scroll-mt-20 border-t border-rule" aria-label={`Chat with ${otherName}`}>
      <header className="flex items-center gap-1 px-(--gutter) py-2">
        <h2 className="flex-1 text-title">Chat</h2>
        {call}
        <button type="button" onClick={onReport} aria-label={`Report ${otherName}`} className="grid size-11 place-items-center rounded-full text-error hover:bg-error-50 active:opacity-70"><Icon name="flag" className="size-5" /></button>
        <button type="button" aria-pressed={isOff} aria-label={isOff ? `${otherName} is blocked` : `Block ${otherName}`}
          onClick={() => update(s => ({ blocked: s.blocked.includes(bookingId) ? s.blocked : [...s.blocked, bookingId] }))}
          className={`grid size-11 place-items-center rounded-full hover:bg-paper-2 active:opacity-70 ${isOff ? 'text-error' : 'text-muted'}`}><Icon name="block" className="size-5" /></button>
      </header>

      <ol className="space-y-3 px-(--gutter) pb-4" aria-live="polite">
        {list.length === 0 && open && !isOff && <li className="py-6 text-center text-sm text-muted">No messages yet.</li>}
        {list.map(m => m.from === 'system' ? (
          <li key={m.id} className="flex justify-center"><p className="max-w-[85%] rounded-full bg-paper-2 px-3 py-1 text-center text-xs text-muted">{m.body}</p></li>
        ) : (
          <li key={m.id} className={`flex flex-col ${m.from === me ? 'items-end' : 'items-start'}`}>
            <p className={`max-w-[80%] rounded-2xl px-3.5 py-2 leading-snug ${m.from === me ? 'rounded-br-md bg-teal text-accent-ink' : 'rounded-bl-md bg-surface text-ink ring-1 ring-rule'}`}>{m.body}</p>
            <span className="mt-1 px-1 text-xs text-muted">{m.from === me ? 'You' : otherName}, {timeOf(m.at)}</span>
          </li>
        ))}
        {typing && <li className="text-sm text-muted">{otherName} is typing…</li>}
      </ol>
      <div ref={end} />

      {open && !isOff ? (
        <form onSubmit={send} className={`${docked ? 'sticky bottom-0' : ''} z-(--z-sticky) border-t border-rule bg-paper px-(--gutter) py-2.5`}>
          {note && <p role="alert" className={`mb-2 rounded-lg px-3 py-2 text-sm ${note.tone === 'error' ? 'bg-error-50 text-error' : 'bg-marigold-50 text-marigold-ink'}`}>{note.text}</p>}
          <div className="flex items-center gap-2">
            <label htmlFor={`msg-${bookingId}`} className="sr-only">Message</label>
            <input id={`msg-${bookingId}`} className="field rounded-full px-4" value={text} maxLength={500} onChange={e => { setText(e.target.value); setNote(null); }} placeholder={`Message ${otherName}`} autoComplete="off" />
            <button aria-label="Send" disabled={!text.trim()} className="grid size-11 shrink-0 place-items-center rounded-full bg-teal text-accent-ink hover:bg-teal-700 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55"><Icon name="arrow" className="size-5" /></button>
          </div>
          <p className="mt-1.5 text-xs text-muted">Numbers, links, handles and UPI IDs are blocked.</p>
        </form>
      ) : (
        <p className="mx-(--gutter) mb-4 rounded-lg bg-paper-2 px-3 py-3 text-sm text-muted">{isOff ? `You blocked ${otherName}. They can’t message or book you again.` : 'Chat is closed. Chats open when a booking is accepted and close 24 hours after the outing.'}</p>
      )}
    </section>
  );
}

const logCall = (bookingId: string, secs: number, reason = '') =>
  update(s => ({ messages: [...s.messages, { id: uid('m'), bookingId, from: 'system', body: `Voice call, ${Math.floor(secs / 60)} min ${secs % 60} s${reason}`, at: Date.now() }] }));

/** In-app voice call: numbers never shown, 7am to 10pm only, hard cap of 10 minutes. */
export function CallButton({ bookingId, otherName, onReport }: { bookingId: string; otherName: string; onReport: () => void }) {
  const [state, setState] = useState<'idle' | 'ringing' | 'live'>('idle');
  const [secs, setSecs] = useState(0);
  const allowed = callAllowed(useNow());

  useEffect(() => {
    if (state === 'ringing') { const t = setTimeout(() => setState('live'), 1500); return () => clearTimeout(t); }
    if (state === 'live') {
      const tick = setInterval(() => setSecs(s => s + 1), 1000);
      // Hard cap: the call ends itself at the limit
      const cap = setTimeout(() => { logCall(bookingId, CALL_CAP_MIN * 60, ', ended at the 10-minute limit'); setState('idle'); setSecs(0); }, CALL_CAP_MIN * 60e3);
      return () => { clearInterval(tick); clearTimeout(cap); };
    }
  }, [state, bookingId]);

  const hangUp = (reason = '') => {
    if (state === 'live') logCall(bookingId, secs, reason);
    setState('idle'); setSecs(0);
  };

  return (
    <>
      <button type="button" disabled={!allowed} onClick={() => setState('ringing')} aria-label={allowed ? `Call ${otherName}` : 'Calls are open 7am to 10pm'}
        className="grid size-11 place-items-center rounded-full text-teal-700 hover:bg-teal-50 active:opacity-70 disabled:cursor-not-allowed disabled:opacity-55">
        <Icon name="phone" className="size-5" />
      </button>
      {state !== 'idle' && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/90 p-6 text-center text-accent-ink" role="dialog" aria-modal="true" aria-label={`Call with ${otherName}`}>
          <div className="space-y-4">
            <span className="mx-auto grid size-24 place-items-center rounded-full bg-surface/10 font-display text-4xl">{otherName[0]}</span>
            <p className="font-display text-2xl">{otherName}</p>
            <p className="text-accent-ink/80">{state === 'ringing' ? 'Calling in the app…' : `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}, ends at 10:00`}</p>
            <p className="text-sm text-accent-ink/60">Phone numbers are never shown to either of you.</p>
            <div className="flex justify-center gap-3 pt-4">
              <button className="btn-sos" onClick={() => hangUp()}>End call</button>
              <button className="btn bg-surface/10 text-accent-ink hover:bg-surface/20" onClick={() => { hangUp(', ended by a report'); onReport(); }}><Icon name="flag" className="size-4" />Report</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Report form: freezes the booking and holds any payout. */
export function ReportForm({ bookingId, by, against, onDone }: { bookingId: string; by: string; against: string; onDone: () => void }) {
  const [cat, setCat] = useState(REPORT_CATEGORIES[0]);
  const [detail, setDetail] = useState('');
  return (
    <form className="card space-y-3 border-l-4 border-error p-5" onSubmit={e => {
      e.preventDefault();
      update(s => ({
        reports: [{ id: uid('r'), bookingId, by, against, category: cat, detail, at: Date.now(), status: 'open' }, ...s.reports],
        bookings: s.bookings.map(b => b.id === bookingId ? { ...b, status: 'reported', holdReason: `Report open: ${cat.toLowerCase()}` } : b),
      }));
      onDone();
    }}>
      <h2 className="text-lg">Report a problem</h2>
      <p className="text-sm text-muted">The booking freezes and any payout is held. Our team reviews within 2 hours during booking hours. Only the trust team sees this.</p>
      <label className="block"><span className="label">What happened?</span>
        <select className="field" value={cat} onChange={e => setCat(e.target.value)}>{REPORT_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      </label>
      <label className="block"><span className="label">Details (optional)</span>
        <textarea className="field min-h-24 py-2" value={detail} onChange={e => setDetail(e.target.value)} maxLength={800} />
      </label>
      <div className="flex gap-2"><button className="btn-sos">Send report</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** SOS: always visible during an outing. Alerts the team + emergency contact, offers 112 and a discreet fake call. */
export function SosButton({ bookingId, by, venueName }: { bookingId: string; by: string; venueName: string }) {
  const { emergency } = useDemo();
  const [open, setOpen] = useState(false);
  const [fake, setFake] = useState(false);
  const [sosId, setSosId] = useState('');

  function press() {
    const id = uid('s');
    const t = timeOf(Date.now());
    update(s => ({ sos: [{ id, bookingId, by, at: Date.now(), timeline: [`${t} SOS pressed at ${venueName}`, `${t} Safety team alerted with live location`, `${t} ${s.emergency ? s.emergency.name : 'Emergency contact'} sent live location`] }, ...s.sos] }));
    setSosId(id); setOpen(true);
  }
  function safe() {
    update(s => ({ sos: s.sos.map(e => e.id === sosId ? { ...e, resolvedAt: Date.now(), timeline: [...e.timeline, `${timeOf(Date.now())} Marked safe by user`] } : e) }));
    setOpen(false); setFake(false);
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
        <button onClick={press} className="btn-sos min-h-14 px-8 text-lg shadow-lg"><Icon name="sos" />SOS</button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-4" role="alertdialog" aria-modal="true" aria-labelledby="sos-title">
          {fake ? (
            <div className="w-full max-w-sm rounded-3xl bg-ink-2 p-8 text-center text-accent-ink">
              <p className="text-accent-ink/70">Incoming call</p>
              <p className="mt-2 font-display text-3xl">Mummy</p>
              <p className="mt-1 text-accent-ink/60">mobile</p>
              <p className="mt-6 text-sm text-accent-ink/70">Use this call to excuse yourself politely. Our team is still watching your location.</p>
              <div className="mt-8 flex justify-center gap-6">
                <button className="btn-sos size-16 px-0" onClick={() => setFake(false)} aria-label="Decline">✕</button>
                <button className="btn size-16 bg-success px-0 text-accent-ink" onClick={() => setFake(false)} aria-label="Accept">✓</button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-6">
              <h2 id="sos-title" className="flex items-center gap-2 text-2xl text-error"><Icon name="sos" />Help is on the way</h2>
              <ul className="space-y-2 text-sm">
                <li className="flex gap-2"><Icon name="check" className="size-4 text-success" />Our safety team has your live location and is calling you now.</li>
                <li className="flex gap-2"><Icon name="check" className="size-4 text-success" />{emergency ? `${emergency.name} has been sent your location.` : 'Add an emergency contact in Account so we can alert them.'}</li>
              </ul>
              <a href="tel:112" className="btn-sos w-full text-lg">Call 112 now</a>
              <button className="btn-ghost w-full" onClick={() => setFake(true)}>Get a fake call to leave politely</button>
              <button className="w-full text-sm font-semibold text-teal underline underline-offset-4" onClick={safe}>I’m safe now</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
