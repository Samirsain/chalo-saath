'use client';
import Link from 'next/link';
import { Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, customer } from '@/lib/data';
import { span } from '@/lib/format';
import { useState } from 'react';
import { replyTo } from '@/lib/live';
import { checkMessage } from '@/lib/rules';
import { useDemo } from '@/lib/store';
import { RequestCard } from '../request-card';

export default function Requests() {
  const { bookings, me, inbox = [] } = useDemo();
  const mine = bookings.filter(b => b.companionId === me.companion);
  const pending = mine.filter(b => b.status === 'requested').sort((a, b) => a.createdAt - b.createdAt);
  const answered = mine.filter(b => b.status === 'accepted' || b.status === 'declined').sort((a, b) => b.startAt - a.startAt);
  return (
    <div className="space-y-8">
      <section>
        <h1 className="mb-1 text-2xl">Requests</h1>
        <p className="mb-4 text-muted">You have 6 hours to answer each one. Accept only what suits you; declining never counts against you.</p>
        {pending.length === 0 ? <Empty icon="check" title="No pending requests" /> : <div className="space-y-4">{pending.map(b => <RequestCard key={b.id} b={b} />)}</div>}
      </section>
      {inbox.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl">Questions</h2>
          <p className="mb-3 text-sm text-muted">Asked before booking. Answer about the activity only; numbers and handles are blocked.</p>
          <ul className="card divide-y divide-rule">{inbox.map(q => <Question key={q.id} q={q} />)}</ul>
        </section>
      )}
      {answered.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">Answered</h2>
          <ul className="card divide-y divide-rule">
            {answered.map(b => (
              <li key={b.id}>
                <Link href={`/outings/${b.id}?as=companion`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-teal-50/50">
                  <span className="flex-1">{ACTIVITIES[b.activity].short} with {customer(b.customerId).name}, {span(b.startAt, b.hours)}</span>
                  <StatusChip status={b.status} />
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
    <li className="space-y-2 p-4">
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
