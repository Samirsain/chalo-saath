'use client';
import Link from 'next/link';
import { Empty, PageHead, StatusChip } from '@/components/ui';
import { ACTIVITIES, customer } from '@/lib/data';
import { when } from '@/lib/format';
import { useState } from 'react';
import { replyTo } from '@/lib/live';
import { checkMessage, lapsed } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';
import { RequestCard } from '../request-card';

export default function Requests() {
  const { bookings, me, inbox = [] } = useDemo();
  const now = useNow();
  const mine = bookings.filter(b => b.companionId === me.companion);
  const pending = mine.filter(b => b.status === 'requested' && !lapsed(b, now)).sort((a, b) => a.createdAt - b.createdAt);
  const answered = mine.filter(b => b.status !== 'requested' || lapsed(b, now)).sort((a, b) => b.startAt - a.startAt);
  return (
    <div className="wrap space-y-8 pt-5 pb-8">
      <section>
        <PageHead title="Requests">You have 6 hours to answer each one. Declining never counts against you.</PageHead>
        {pending.length === 0 ? <Empty icon="check" title="No new requests">They show here the moment a customer asks for an outing.</Empty> : <div className="space-y-4">{pending.map(b => <RequestCard key={b.id} b={b} />)}</div>}
      </section>
      {inbox.length > 0 && (
        <section>
          <h2 className="mb-1">Questions</h2>
          <p className="mb-3 text-sm text-muted">Asked before booking. Answer about the activity only; numbers and handles are blocked.</p>
          <ul className="divide-y divide-rule border-y border-rule">{inbox.map(q => <Question key={q.id} q={q} />)}</ul>
        </section>
      )}
      {answered.length > 0 && (
        <section>
          <h2 className="mb-1">Earlier</h2>
          <ul className="divide-y divide-rule">
            {answered.map(b => (
              <li key={b.id}>
                <Link href={`/outings/${b.id}?as=companion`} transitionTypes={['nav-forward']} className="-mx-(--gutter) flex items-center gap-3 px-(--gutter) py-3.5 hover:bg-paper-2 active:bg-paper-2">
                  <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}</span><span className="text-sm text-muted">{when(b.startAt)}</span></span>
                  <StatusChip status={b.status} lapsed={lapsed(b, now)} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Question({ q }: { q: { id: string; customerId: string; body: string; reply: string | null } }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const errId = `qerr-${q.id}`;
  return (
    <li className="space-y-2 py-4">
      <p className="text-sm text-muted">{customer(q.customerId).name} asked</p>
      <p className="text-ink">{q.body}</p>
      {q.reply ? <p className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-ink"><span className="block text-xs text-muted">Your reply</span>{q.reply}</p> : (
        <form className="flex gap-2" onSubmit={async e => {
          e.preventDefault();
          const r = checkMessage(text);
          if (r.action === 'block') return setErr(r.reason);
          setBusy(true); await replyTo(q.id, text.trim()); setBusy(false);
        }}>
          <label className="sr-only" htmlFor={`reply-${q.id}`}>Your reply</label>
          <input id={`reply-${q.id}`} className="field" maxLength={300} placeholder="Write a reply" value={text} onChange={e => { setText(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby={err ? errId : undefined} />
          <button className="btn-primary shrink-0" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Reply'}</button>
        </form>
      )}
      {err && <p id={errId} role="alert" className="text-sm text-error">{err}</p>}
    </li>
  );
}
