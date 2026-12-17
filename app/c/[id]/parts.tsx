'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/ui';
import { inr } from '@/lib/format';
import { checkMessage, PRE_BOOKING_QUESTIONS } from '@/lib/rules';
import { update, useDemo } from '@/lib/store';

export function ProfileAvatar({ name, tint }: { name: string; tint: string }) {
  const { signedIn } = useDemo();
  return <Avatar name={name} tint={tint} size="size-20 text-3xl" blurred={!signedIn} />;
}

/** Up to 3 short, text-only questions before booking, through the same filter as chat. */
export function AskQuestion({ id, name }: { id: string; name: string }) {
  const { questions, answers, signedIn } = useDemo();
  const sent = questions[id] ?? [];
  const replies = answers?.[id] ?? [];
  const [text, setText] = useState('');
  const [note, setNote] = useState<{ tone: 'error' | 'warn'; text: string } | null>(null);
  const left = PRE_BOOKING_QUESTIONS - sent.length;

  function send(e: React.FormEvent) {
    e.preventDefault();
    const r = checkMessage(text);
    if (r.action === 'block') return setNote({ tone: 'error', text: r.reason });
    update(s => ({ questions: { ...s.questions, [id]: [...(s.questions[id] ?? []), text.trim()] } }));
    setText('');
    setNote(r.action === 'flag' ? { tone: 'warn', text: r.reason } : null);
  }

  return (
    <section className="card p-5" aria-labelledby="ask">
      <h2 id="ask" className="text-lg">Ask {name} a question</h2>
      <p className="mt-1 text-sm text-muted">About the activity only. Up to {PRE_BOOKING_QUESTIONS} short messages, text only.</p>
      {sent.length > 0 && (
        <ul className="mt-3 space-y-2">
          {sent.map((q, i) => (
            <li key={i} className="space-y-2">
              <p className="ml-6 rounded-xl rounded-br-sm bg-teal px-3 py-2 text-sm text-accent-ink">{q}</p>
              {replies[i] ? <p className="mr-6 rounded-xl rounded-bl-sm border border-rule bg-paper-2 px-3 py-2 text-sm text-ink"><span className="block text-xs text-muted">{name}</span>{replies[i]}</p>
                : <p className="text-right text-xs text-muted">Waiting for {name}’s reply</p>}
            </li>
          ))}
        </ul>
      )}
      {!signedIn ? (
        <Link href={`/signin?next=/c/${id}`} className="btn-ghost mt-4 w-full">Sign in to ask</Link>
      ) : left > 0 ? (
        <form onSubmit={send} className="mt-4 space-y-2">
          <label className="sr-only" htmlFor="q">Your question</label>
          <textarea id="q" className="field min-h-20 py-2" maxLength={200} value={text} onChange={e => { setText(e.target.value); setNote(null); }} placeholder="Is Saturday morning good for a walk near Albert Hall?" />
          {note && <p role="alert" className={`text-sm ${note.tone === 'error' ? 'text-error' : 'text-marigold-ink'}`}>{note.text}</p>}
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">{left} of {PRE_BOOKING_QUESTIONS} left</span>
            <button className="btn-primary min-h-10" disabled={!text.trim()}>Send</button>
          </div>
        </form>
      ) : (
        <p className="mt-4 rounded-lg bg-paper-2 p-3 text-sm text-muted">You’ve used all {PRE_BOOKING_QUESTIONS} questions. Book an outing to chat freely.</p>
      )}
    </section>
  );
}

export function BookBar({ id, name, from }: { id: string; name: string; from: number }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-(--container) border-t border-rule bg-surface">
      <div className="wrap flex items-center gap-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{name}, from {inr(from)}/hr</p>
          <p className="hidden truncate text-xs text-muted">Outings are public and platonic. Requests for anything else end your account.</p>
        </div>
        <Link href={`/book/${id}`} className="btn-primary">Book an outing</Link>
      </div>
    </div>
  );
}
