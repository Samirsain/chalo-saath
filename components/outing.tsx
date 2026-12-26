'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import type { Message } from '@/lib/data';
import { timeOf } from '@/lib/format';
import { checkMessage } from '@/lib/rules';
import { uid, update, useDemo } from '@/lib/store';

type Side = 'customer' | 'companion';
const isBlocked = (m: Message) => m.flagged?.startsWith('Blocked');

export const REPORT_CATEGORIES = ['Asked to move off the app', 'Asked to meet at a hotel, home or private place', 'Sexual or romantic request', 'Rude or harassing', 'Late or no-show', 'Felt unsafe', 'Something else'];

/** Booking chat: filters run before "sending", blocked text never reaches the other side (it is logged for the trust team). */
export function Chat({ bookingId, me, otherName, open, onReport, docked = true }: { bookingId: string; me: Side; otherName: string; open: boolean; onReport: () => void; docked?: boolean }) {
  const { messages, blocked } = useDemo();
  const list = messages.filter(m => m.bookingId === bookingId && !isBlocked(m)).sort((a, b) => a.at - b.at);
  const [text, setText] = useState('');
  const [note, setNote] = useState<{ tone: 'error' | 'warn'; text: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(list.length);
  // Follow new messages only; opening the screen never scrolls the page. Braces: newer browsers return a Promise here, which React would call as cleanup.
  // A link to the chat (from Messages) lands on it. Next's own scroll is lost when the loading outline shows first.
  useEffect(() => { if (location.hash === '#chat') document.getElementById('chat')?.scrollIntoView(); }, []);
  useEffect(() => { if (list.length > seen.current) end.current?.scrollIntoView({ block: 'nearest' }); seen.current = list.length; }, [list.length]);
  const [opened] = useState(() => Date.now()); // only messages that arrive while you watch ease in
  const isOff = blocked.includes(bookingId);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const r = checkMessage(body);
    const msg: Message = { id: uid('m'), bookingId, from: me, body, at: Date.now(), flagged: r.action === 'send' ? undefined : `${r.action === 'block' ? 'Blocked' : 'Flagged'}: ${r.reason}` };
    void update(s => ({ messages: [...s.messages, msg] }));
    if (r.action === 'block') return setNote({ tone: 'error', text: r.reason });
    setText('');
    setNote(r.action === 'flag' ? { tone: 'warn', text: r.reason } : null);
  }

  return (
    <section id="chat" className="card mx-(--gutter) mt-6 scroll-mt-4" aria-label={`Chat with ${otherName}`}>
      <header className="flex items-center gap-1 py-2 pr-2 pl-4">
        <h2 className="flex-1 text-title">Chat</h2>
        <button type="button" onClick={onReport} aria-label={`Report ${otherName}`} className="grid size-11 place-items-center rounded-full text-error hover:bg-error-50 active:opacity-70"><Icon name="flag" className="size-5" /></button>
        <button type="button" aria-pressed={isOff} aria-label={isOff ? `Unblock ${otherName}` : `Block ${otherName}`}
          onClick={() => update(s => ({ blocked: s.blocked.includes(bookingId) ? s.blocked.filter(x => x !== bookingId) : [...s.blocked, bookingId] }))}
          className={`grid size-11 place-items-center rounded-full hover:bg-paper-2 active:opacity-70 ${isOff ? 'text-error' : 'text-muted'}`}><Icon name="block" className="size-5" /></button>
      </header>

      <ol className="space-y-3 px-(--gutter) pb-4" aria-live="polite">
        {list.length === 0 && open && !isOff && <li className="py-6 text-center text-sm text-muted">No messages yet.</li>}
        {list.map(m => m.from === 'system' ? (
          <li key={m.id} className="flex justify-center"><p className="max-w-[85%] rounded-full bg-paper-2 px-3 py-1 text-center text-xs text-muted">{m.body}</p></li>
        ) : (
          <li key={m.id} className={`${m.at > opened ? 'enter' : ''} flex flex-col ${m.from === me ? 'items-end' : 'items-start'}`}>
            <p className={`max-w-[80%] rounded-2xl px-3.5 py-2 leading-snug ${m.from === me ? 'rounded-br-md bg-teal text-accent-ink' : 'rounded-bl-md bg-paper-2 text-ink'}`}>{m.body}</p>
            <span className="mt-1 px-1 text-xs text-muted">{m.from === me ? 'You' : otherName}, {timeOf(m.at)}</span>
          </li>
        ))}
      </ol>
      <div ref={end} />

      {open && !isOff ? (
        <form onSubmit={send} className={`${docked ? 'sticky bottom-0' : ''} z-(--z-sticky) rounded-b-card border-t border-rule bg-surface px-3 py-2.5`}>
          {note && <p role="alert" className={`mb-2 rounded-lg px-3 py-2 text-sm ${note.tone === 'error' ? 'bg-error-50 text-error' : 'bg-marigold-50 text-marigold-ink'}`}>{note.text}</p>}
          <div className="flex items-center gap-2">
            <label htmlFor={`msg-${bookingId}`} className="sr-only">Message</label>
            <input id={`msg-${bookingId}`} className="field rounded-full px-4" value={text} maxLength={500} onChange={e => { setText(e.target.value); setNote(null); }} placeholder={`Message ${otherName}`} autoComplete="off" />
            <button aria-label="Send" disabled={!text.trim()} className="grid size-11 shrink-0 place-items-center rounded-full bg-teal text-accent-ink hover:bg-teal-700 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55"><Icon name="arrow" className="size-5" /></button>
          </div>
          <p className="mt-1.5 text-xs text-muted">Numbers, links, handles and UPI IDs are blocked.</p>
        </form>
      ) : (
        <p className="mx-(--gutter) mb-4 rounded-lg bg-paper-2 px-3 py-3 text-sm text-muted">{isOff ? `You blocked ${otherName}. You can’t message each other, and they can’t be matched with you again. Tap the block icon to undo.` : 'Chat is closed. Chats open when a booking is accepted and close 24 hours after the outing.'}</p>
      )}
    </section>
  );
}

/** Report form: freezes the booking for the trust team. */
export function ReportForm({ bookingId, by, against, onDone }: { bookingId: string; by: string; against: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [cat, setCat] = useState(REPORT_CATEGORIES[0]);
  const [detail, setDetail] = useState('');
  return (
    <form className="enter card space-y-3 p-5" onSubmit={async e => {
      e.preventDefault();
      setBusy(true);
      const ok = await update(s => ({
        reports: [{ id: uid('r'), bookingId, by, against, category: cat, detail, at: Date.now(), status: 'open' }, ...s.reports],
        bookings: s.bookings.map(b => b.id === bookingId ? { ...b, status: 'reported', holdReason: `Report open: ${cat.toLowerCase()}` } : b),
      }));
      setBusy(false);
      if (ok) onDone();
    }}>
      <h2 className="text-title">Report a problem</h2>
      <p className="text-sm text-muted">The booking freezes. Our team reviews within 2 hours during booking hours. Only the trust team sees this.</p>
      <label className="block"><span className="label">What happened?</span>
        <select className="field" value={cat} onChange={e => setCat(e.target.value)}>{REPORT_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      </label>
      <label className="block"><span className="label">Details (optional)</span>
        <textarea className="field min-h-24 py-2" value={detail} onChange={e => setDetail(e.target.value)} maxLength={800} />
      </label>
      <div className="flex gap-2"><button className="btn-sos" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

/** A maps link to where this phone is now, or null when location is off or slow. */
function whereAmI(): Promise<string | null> {
  return new Promise(done => {
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition(p => done(`https://maps.google.com/?q=${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`), () => done(null), { enableHighAccuracy: true, timeout: 10e3 });
  });
}
const smsTo = (phone: string, text: string) => `sms:${phone}?&body=${encodeURIComponent(text)}`; // "?&" works on both iPhone and Android

/** Sends this phone's location as a text to the emergency contact, or to anyone through the share sheet. */
export function ShareLocation({ venueName }: { venueName: string }) {
  const { emergency } = useDemo();
  const [state, setState] = useState<'idle' | 'finding' | 'failed'>('idle');
  async function share() {
    setState('finding');
    const at = await whereAmI();
    if (!at) return setState('failed');
    setState('idle');
    const text = `I’m on a Chalo Saath outing at ${venueName}. I’m here now: ${at}`;
    if (emergency) location.href = smsTo(emergency.phone, text);
    else if (navigator.share) await navigator.share({ text }).catch(() => {});
    else location.href = smsTo('', text);
  }
  return (
    <div>
      <button type="button" className="btn-ghost w-full" disabled={state === 'finding'} onClick={share}><Icon name="pin" className="size-4" />{state === 'finding' ? 'Finding your location…' : emergency ? `Text my location to ${emergency.name}` : 'Share my location'}</button>
      {state === 'failed' && <p role="alert" className="mt-2 text-sm text-error">We couldn’t read your location. Turn on location for this app in your phone’s settings.</p>}
    </div>
  );
}

/** SOS: always visible during an outing. 112 comes first; the alert also goes to our team, and one tap texts the emergency contact. Says only what really happened. */
export function SosButton({ bookingId, by, venueName }: { bookingId: string; by: string; venueName: string }) {
  const { emergency } = useDemo();
  const ref = useRef<HTMLDialogElement>(null);
  const [fake, setFake] = useState(false);
  const [sosId, setSosId] = useState('');
  const [sent, setSent] = useState<'sending' | 'sent' | 'failed'>('sending');
  const [place, setPlace] = useState('');

  async function press() {
    ref.current?.showModal();
    if (sosId) return; // already raised: just show the screen again
    const id = uid('s');
    setSosId(id); setSent('sending');
    const ok = await update(s => ({ sos: [{ id, bookingId, by, at: Date.now(), timeline: [`${timeOf(Date.now())} SOS pressed at ${venueName}`] }, ...s.sos] }));
    setSent(ok ? 'sent' : 'failed');
    const at = await whereAmI();
    if (!at) return;
    setPlace(at);
    void update(s => ({ sos: s.sos.map(e => (e.id === id ? { ...e, timeline: [...e.timeline, `${timeOf(Date.now())} Location: ${at}`] } : e)) }));
  }
  function safe() {
    void update(s => ({ sos: s.sos.map(e => e.id === sosId ? { ...e, resolvedAt: Date.now(), timeline: [...e.timeline, `${timeOf(Date.now())} Marked safe by user`] } : e) }));
    setSosId(''); setFake(false);
    ref.current?.close();
  }

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <button type="button" id="sos" onClick={press} className="btn-sos pointer-events-auto min-h-14 px-8 text-lg shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--color-error)_60%,transparent)]"><Icon name="sos" />SOS</button>
      </div>
      <dialog ref={ref} role="alertdialog" aria-labelledby="sos-title" className={fake ? 'pane m-0 h-dvh max-h-none w-full max-w-none bg-ink text-accent-ink' : 'sheet'}>
        {fake ? (
          <div className="mx-auto flex h-full max-w-(--container) flex-col items-center px-8 pt-24 pb-16 text-center">
            <h2 id="sos-title" className="font-display text-4xl">Mummy</h2>
            <p className="mt-2 text-accent-ink/70">Incoming call, mobile</p>
            <div className="mt-auto flex w-full max-w-xs justify-between">
              <button type="button" className="btn size-16 rounded-full bg-error px-0" onClick={() => setFake(false)} aria-label="End the fake call"><Icon name="phone" className="size-7 rotate-[135deg]" /></button>
              <button type="button" className="btn size-16 rounded-full bg-success px-0" onClick={() => setFake(false)} aria-label="Answer the fake call"><Icon name="phone" className="size-7" /></button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <h2 id="sos-title" className="flex items-center gap-2 text-section text-error"><Icon name="sos" className="size-6" />In danger? Call 112 now</h2>
            <p role="status" className={`flex gap-2 text-sm ${sent === 'failed' ? 'font-semibold text-error' : 'text-ink-2'}`}>
              {sent === 'sent' && <Icon name="check" className="pop mt-0.5 size-4 shrink-0 text-success" />}
              {sent === 'sending' ? 'Alerting our safety team…' : sent === 'sent' ? `Our safety team has your alert${place ? ' and your location' : ''}.` : 'The alert didn’t reach our team. Please call 112.'}
            </p>
            <a href="tel:112" className="btn-sos min-h-14 w-full text-lg"><Icon name="phone" className="size-5" />Call 112</a>
            {emergency
              ? <a href={smsTo(emergency.phone, `I need help. I’m at ${venueName} on a Chalo Saath outing. ${place && `My location: ${place}`}`)} className="btn-ghost min-h-12 w-full">Text {emergency.name} where I am</a>
              : <p className="text-sm text-muted">You have no emergency contact yet. Add one in your profile settings, for next time.</p>}
            <button type="button" className="btn-ghost min-h-12 w-full" onClick={() => setFake(true)}>Fake a phone call to leave</button>
            <button type="button" className="min-h-12 w-full font-semibold text-teal-700 underline underline-offset-4" onClick={safe}>I’m safe now</button>
          </div>
        )}
      </dialog>
    </>
  );
}
