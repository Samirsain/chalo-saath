'use client';
import Link from 'next/link';
import { useState } from 'react';
import { inr } from '@/lib/format';
import { checkMessage, PRE_BOOKING_QUESTIONS } from '@/lib/rules';
import { update, useDemo } from '@/lib/store';

/** Up to 3 short, text-only questions before booking, through the same filter as chat. */
export function AskQuestion({ id, name }: { id: string; name: string }) {
  const { questions, answers, signedIn, me } = useDemo();
  const sent = questions[id] ?? [];
  const replies = answers?.[id] ?? [];
  const [text, setText] = useState('');
  const [note, setNote] = useState<{ tone: 'error' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const left = PRE_BOOKING_QUESTIONS - sent.length;

  if (signedIn && !me.customer) return null; // a companion-only login can't ask or book

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const r = checkMessage(text);
    if (r.action === 'block') return setNote({ tone: 'error', text: r.reason });
    setBusy(true);
    const ok = await update(s => ({ questions: { ...s.questions, [id]: [...(s.questions[id] ?? []), text.trim()] } }));
    setBusy(false);
    if (!ok) return; // the header says why; the text stays so it can be sent again
    setText('');
    setNote(r.action === 'flag' ? { tone: 'warn', text: r.reason } : null);
  }

  return (
    <section aria-labelledby="ask">
      <h2 id="ask" className="text-title">Ask {name} a question</h2>
      <p className="mt-1 text-sm text-muted">About the activity only. Up to {PRE_BOOKING_QUESTIONS} short messages, text only.</p>
      {sent.length > 0 && (
        <ul className="mt-3 space-y-2">
          {sent.map((q, i) => (
            <li key={i} className="enter space-y-2">
              <p className="ml-6 rounded-xl rounded-br-sm bg-teal px-3 py-2 text-sm text-accent-ink">{q}</p>
              {replies[i] ? <p className="mr-6 rounded-xl rounded-bl-sm border border-rule bg-paper-2 px-3 py-2 text-sm text-ink"><span className="block text-xs text-muted">{name}</span>{replies[i]}</p>
                : <p className="text-right text-xs text-muted">Waiting for {name}’s reply</p>}
            </li>
          ))}
        </ul>
      )}
      {!signedIn ? (
        <Link href={`/signin?next=${encodeURIComponent(`/c/${id}`)}`} className="btn-ghost mt-4 w-full">Sign in to ask</Link>
      ) : left > 0 ? (
        <form onSubmit={send} className="mt-4 space-y-2">
          <label className="sr-only" htmlFor="q">Your question</label>
          <textarea id="q" className="field min-h-20 py-2" maxLength={200} value={text} onChange={e => { setText(e.target.value); setNote(null); }} placeholder="Is Saturday morning good for a walk?" />
          {note && <p role="alert" className={`text-sm ${note.tone === 'error' ? 'text-error' : 'text-marigold-ink'}`}>{note.text}</p>}
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">{left} of {PRE_BOOKING_QUESTIONS} left</span>
            <button className="btn-primary" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</button>
          </div>
        </form>
      ) : (
        <p className="mt-4 rounded-lg bg-paper-2 p-3 text-sm text-muted">You’ve used all {PRE_BOOKING_QUESTIONS} questions. Book an outing to chat freely.</p>
      )}
    </section>
  );
}

/** The bar at the foot of a profile. What it offers depends on who is looking: a guest, a customer, the companion themselves, or a companion-only login. */
export function BookBar({ id, name, from, paused }: { id: string; name: string; from: number; paused?: boolean }) {
  const { ready, signedIn, me, bookings, blocked } = useDemo();
  const mine = me.companion === id;
  const hostOnly = signedIn && !me.customer && !mine;
  const isBlocked = bookings.some(b => b.companionId === id && blocked.includes(b.id));
  const [line, action] = mine ? ['Your public profile', <Link key="a" href="/partner/profile?tab=Details" className="btn-ghost">Edit details</Link>]
    : hostOnly ? ['You’re signed in as a companion', <Link key="a" href="/partner/profile?tab=Settings" className="btn-ghost">Book too</Link>]
    : isBlocked ? [`You blocked ${name}`, null]
    : paused ? [`${name} isn’t taking bookings right now`, null]
    : [`From ${inr(from)} an hour`, <Link key="a" href={!ready || signedIn ? `/book/${id}` : `/signin?next=${encodeURIComponent(`/book/${id}`)}`} transitionTypes={['nav-forward']} className="btn-primary min-h-12">{ready && !signedIn ? 'Sign in to book' : `Book ${name}`}</Link>];
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-(--container) border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="wrap flex min-h-18 items-center gap-4 py-3">
        <p className="min-w-0 flex-1 font-semibold text-ink tabular-nums">{line}</p>
        {action}
      </div>
    </div>
  );
}
