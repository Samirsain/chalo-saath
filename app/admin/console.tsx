'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Empty } from '@/components/ui';
import {
  ACTIVITIES, CITIES, COMPANIONS, CUSTOMERS, GRIEVANCES, METRICS, MODERATION_QUEUE, STATUS_LABEL, USERS, VENUES, VENUE_SUGGESTIONS, VERIFICATION_QUEUE,
  type Booking, type CityKey, type Report,
} from '@/lib/data';
import { fmtHour, price } from '@/lib/rules';
import { inr, timeOf, when } from '@/lib/format';
import { update, useDemo } from '@/lib/store';
import { adminLogout } from './actions';

type Tab = 'reports' | 'verify' | 'moderate' | 'chats' | 'holds' | 'refunds' | 'users' | 'venues' | 'grievances' | 'metrics';
type Option = { label: string; outcome: string; danger?: boolean; blocked?: string };

const YEAR = new Date().getFullYear();
const nameOf = (id: string) => COMPANIONS.find(c => c.id === id)?.name ?? CUSTOMERS.find(c => c.id === id)?.name ?? USERS.find(u => u.id === id)?.name ?? id;
const statusLabel = (b: Booking) => (b.status === 'cancelled_customer' ? 'Cancelled by customer' : STATUS_LABEL[b.status]);

const decide = (id: string, outcome: string) => update(s => ({ decisions: { ...s.decisions, [id]: outcome } }));
const undo = (id: string) => update(s => { const d = { ...s.decisions }; delete d[id]; return { decisions: d }; });
const setBooking = (id: string, patch: Partial<Booking>) => update(s => ({ bookings: s.bookings.map(b => (b.id === id ? { ...b, ...patch } : b)) }));
const actReport = (id: string, status: Report['status'], action: string) => update(s => ({ reports: s.reports.map(r => (r.id === id ? { ...r, status, action } : r)) }));
const resolveSos = (id: string) => update(s => ({ sos: s.sos.map(e => (e.id === id ? { ...e, resolvedAt: Date.now(), timeline: [...e.timeline, `${timeOf(Date.now())} Safety team confirmed the user is safe`] } : e)) }));

export function Console() {
  const s = useDemo();
  const [tab, setTab] = useState<Tab>('reports');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<CityKey>('jaipur');

  const open = (ids: string[]) => ids.filter(id => !s.decisions[id]).length;
  const flagged = s.messages.filter(m => m.flagged);
  const holds = s.bookings.filter(b => b.status === 'reported');
  const refunds = s.bookings.filter(b => b.refund != null || b.status === 'refunded');

  const TABS: [Tab, string, number][] = [
    ['reports', 'Reports and SOS', s.reports.filter(r => r.status === 'open').length + s.sos.filter(e => !e.resolvedAt).length],
    ['verify', 'Verification', open(VERIFICATION_QUEUE.map(q => q.id))],
    ['moderate', 'Photos and bios', open(MODERATION_QUEUE.map(q => q.id))],
    ['chats', 'Flagged chats', open(flagged.map(m => m.id))],
    ['holds', 'Payouts on hold', holds.length],
    ['refunds', 'Refunds', 0],
    ['users', 'Users', 0],
    ['venues', 'Venues', open(VENUE_SUGGESTIONS.map(q => q.id))],
    ['grievances', 'Grievances', GRIEVANCES.filter(g => g.status.startsWith('Open')).length],
    ['metrics', 'Metrics', 0],
  ];

  return (
    <div className="bg-paper md:fixed md:inset-0 md:z-(--z-modal) md:overflow-y-auto">
     <div className="mx-auto max-w-6xl px-(--gutter) py-6 md:px-10 md:py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Trust and safety</h1>
          <p className="mt-1 text-muted">Admin console. Every view of ID documents and selfies is logged.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/" className="btn-ghost min-h-10">Back to app</Link>
          <form action={adminLogout}><button className="btn-ghost min-h-10">Sign out</button></form>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-8">
        <nav aria-label="Admin sections" className="flex h-fit gap-1 overflow-x-auto pb-1 [scrollbar-width:none] md:sticky md:top-6 md:flex-col md:overflow-visible">
          {TABS.map(([k, label, n]) => (
            <button key={k} type="button" onClick={() => setTab(k)} aria-current={tab === k ? 'true' : undefined}
              className={`flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-semibold whitespace-nowrap ${tab === k ? 'bg-teal text-accent-ink' : 'text-ink hover:bg-teal-50'}`}>
              {label}
              {n > 0 && <span className={`rounded-full px-1.5 text-xs tabular-nums ${tab === k ? 'bg-surface/25' : k === 'reports' ? 'bg-error text-accent-ink' : 'bg-marigold text-accent-ink'}`}>{n}</span>}
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-8">
          {tab === 'reports' && (
            <>
              <Section title="SOS events" note="Target: a person answers within 3 minutes during booking hours.">
                {s.sos.length === 0 ? <Empty icon="sos" title="No SOS events" /> : s.sos.map(e => (
                  <Item key={e.id}>
                    <p className="flex flex-wrap items-center gap-2">
                      <Badge tone={e.resolvedAt ? 'ok' : 'sos'} icon="sos">{e.resolvedAt ? `Resolved in ${Math.max(1, Math.round((e.resolvedAt - e.at) / 6e4))} min` : 'Active now'}</Badge>
                      <span className="font-semibold text-ink">{nameOf(e.by)}</span>
                      <span className="text-sm text-muted">Booking {e.bookingId}, {when(e.at)}</span>
                    </p>
                    <ol className="space-y-1 border-l-2 border-rule pl-4 text-sm text-ink-2">{e.timeline.map(t => <li key={t}>{t}</li>)}</ol>
                    {!e.resolvedAt && <button type="button" className="btn-primary min-h-10" onClick={() => resolveSos(e.id)}>Mark resolved: user is safe</button>}
                  </Item>
                ))}
              </Section>
              <Section title="Reports" note="Target: action within 2 hours. The payout for a reported booking stays held until the report closes.">
                {s.reports.length === 0 ? <Empty icon="flag" title="No reports" /> : s.reports.map(r => (
                  <Item key={r.id}>
                    <p className="flex flex-wrap items-center gap-2">
                      <Badge tone={r.status === 'open' ? 'sos' : 'muted'} icon="flag">{r.category}</Badge>
                      <span className="text-sm text-muted">{nameOf(r.by)} reported {nameOf(r.against)}, booking {r.bookingId}, {when(r.at)}</span>
                    </p>
                    <p className="text-ink">{r.detail}</p>
                    {r.status === 'open' ? (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="btn-ghost min-h-10" onClick={() => actReport(r.id, 'actioned', `Warning sent to ${nameOf(r.against)}`)}>Warn</button>
                        <button type="button" className="btn-ghost min-h-10" onClick={() => actReport(r.id, 'actioned', `${nameOf(r.against)} suspended 7 days`)}>Suspend 7 days</button>
                        <button type="button" className="btn-sos min-h-10" onClick={() => actReport(r.id, 'actioned', `${nameOf(r.against)} banned`)}>Ban</button>
                        <button type="button" className="btn-ghost min-h-10" onClick={() => actReport(r.id, 'dismissed', 'Dismissed')}>Dismiss</button>
                      </div>
                    ) : (
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <Badge tone="teal" icon="check">{r.action ?? r.status}</Badge>
                        <button type="button" className="link" onClick={() => actReport(r.id, 'open', '')}>Reopen</button>
                      </p>
                    )}
                  </Item>
                ))}
              </Section>
            </>
          )}

          {tab === 'verify' && (
            <Section title="Verification queue" note="ID, live selfie and date of birth. Anyone under 18 is rejected, whatever else checks out.">
              {VERIFICATION_QUEUE.map(q => {
                const minor = YEAR - Number(q.dob) < 18; // ponytail: birth year only; the live check uses the full date from the ID provider
                const low = q.selfieMatch < 0.8;
                return (
                  <Item key={q.id}>
                    <p className="font-semibold text-ink">{q.name}<span className="font-normal text-muted">, {q.role}, {q.city}, submitted {q.submitted}</span></p>
                    <dl className="grid gap-x-6 gap-y-1 text-sm">
                      <Fact k="ID" v={q.idType} />
                      <Fact k="Selfie match" v={`${Math.round(q.selfieMatch * 100)}%`} bad={low} />
                      <Fact k="Born" v={minor ? `${q.dob} (under 18)` : q.dob} bad={minor} />
                      <Fact k="Code of Conduct quiz" v={q.quiz} />
                    </dl>
                    {q.note && <p className="text-sm text-marigold-ink">{q.note}</p>}
                    <Actions id={q.id} options={[
                      { label: 'Approve', outcome: 'Approved', blocked: minor ? 'Under 18, so approval is locked.' : low ? 'Selfie match is under 80%, so ask for a retake first.' : undefined },
                      { label: 'Ask for retake', outcome: 'Retake requested' },
                      { label: 'Reject', outcome: 'Rejected', danger: true },
                    ]} />
                  </Item>
                );
              })}
            </Section>
          )}

          {tab === 'moderate' && (
            <Section title="Photos and bios" note="Photos must be clear, recent, fully clothed and in a normal setting. Bios can’t hold contact details, links or suggestive language.">
              {MODERATION_QUEUE.map(q => (
                <Item key={q.id}>
                  <p className="flex flex-wrap items-center gap-2"><Badge tone="muted">{q.kind}</Badge><span className="font-semibold text-ink">{q.who}</span></p>
                  <p className="text-ink">{q.detail}</p>
                  <p className="text-sm text-muted">Automatic checks: {q.auto}</p>
                  <Actions id={q.id} options={[
                    { label: 'Approve', outcome: 'Approved' },
                    { label: 'Remove', outcome: 'Removed' },
                    { label: 'Remove and pause profile', outcome: 'Removed, profile paused', danger: true },
                  ]} />
                </Item>
              ))}
            </Section>
          )}

          {tab === 'chats' && (
            <Section title="Flagged chats" note="Off-app requests: warning first, then 7-day suspension. Hotels, homes or private places: 30-day suspension. Anything sexual: permanent ban.">
              {flagged.length === 0 ? <Empty icon="chat" title="No flagged messages" /> : flagged.map(m => {
                const b = s.bookings.find(x => x.id === m.bookingId);
                const who = b && m.from !== 'system' ? nameOf(m.from === 'customer' ? b.customerId : b.companionId) : m.from;
                return (
                  <Item key={m.id}>
                    <p className="flex flex-wrap items-center gap-2"><Badge tone="sos" icon="flag">{m.flagged}</Badge><span className="text-sm text-muted">{who} ({m.from}), booking {m.bookingId}, {when(m.at)}</span></p>
                    <blockquote className="rounded-lg bg-paper-2 p-3 text-ink">“{m.body}”</blockquote>
                    <Actions id={m.id} options={[
                      { label: 'Warn sender', outcome: `Warning sent to ${who}` },
                      { label: 'Suspend 7 days', outcome: `${who} suspended 7 days` },
                      { label: 'Suspend 30 days', outcome: `${who} suspended 30 days`, danger: true },
                      { label: 'Dismiss', outcome: 'Dismissed' },
                    ]} />
                  </Item>
                );
              })}
            </Section>
          )}

          {tab === 'holds' && (
            <Section title="Payouts on hold" note="Release when the report doesn’t hold up. Forfeit when the companion broke the rules: the customer gets a full refund.">
              {holds.length === 0 ? <Empty icon="wallet" title="No payouts on hold" /> : holds.map(b => {
                const p = price(b.rate, b.hours);
                return (
                  <Item key={b.id}>
                    <p className="font-semibold text-ink">{ACTIVITIES[b.activity].short}: {nameOf(b.companionId)} with {nameOf(b.customerId)}<span className="font-normal text-muted">, {when(b.startAt)}, {b.id}</span></p>
                    <dl className="grid gap-x-6 gap-y-1 text-sm">
                      <Fact k="Companion payout" v={inr(p.net)} />
                      <Fact k="Customer paid" v={inr(p.total)} />
                      <Fact k="Reason" v={b.holdReason ?? 'Report open'} bad />
                    </dl>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-primary min-h-10" onClick={() => setBooking(b.id, { status: 'paid_out', holdReason: undefined })}>Release {inr(p.net)} to {nameOf(b.companionId)}</button>
                      <button type="button" className="btn-sos min-h-10" onClick={() => setBooking(b.id, { status: 'refunded', refund: 100, holdReason: undefined })}>Forfeit and refund customer</button>
                    </div>
                  </Item>
                );
              })}
            </Section>
          )}

          {tab === 'refunds' && (
            <Section title="Refunds" note="Refunds go back to the original payment method in 5 to 7 working days. A companion cancellation always refunds in full.">
              {refunds.length === 0 ? <Empty icon="rupee" title="No refunds" /> : refunds.map(b => {
                const pct = b.refund ?? 100;
                return (
                  <Item key={b.id}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <p className="min-w-0 flex-1"><span className="block font-semibold text-ink">{nameOf(b.customerId)}: {ACTIVITIES[b.activity].short} with {nameOf(b.companionId)}</span><span className="text-sm text-muted">{when(b.startAt)}, {b.id}</span></p>
                      <Badge tone="muted">{statusLabel(b)}</Badge>
                      <span className="font-display text-lg font-semibold text-ink tabular-nums">{inr((price(b.rate, b.hours).total * pct) / 100)} <span className="text-sm font-normal text-muted">({pct}%)</span></span>
                    </div>
                  </Item>
                );
              })}
            </Section>
          )}

          {tab === 'users' && (
            <Section title="Users" note="Three low-safety signals from different companions suspend a customer until a person reviews them." tools={
              <label className="block max-w-sm"><span className="label">Search by name</span>
                <input type="search" className="field" value={query} onChange={e => setQuery(e.target.value)} />
              </label>
            }>
              {USERS.filter(u => u.name.toLowerCase().includes(query.trim().toLowerCase())).map(u => (
                <Item key={u.id}>
                  <p className="font-semibold text-ink">{u.name}<span className="font-normal text-muted">, {u.role}, {u.city}</span></p>
                  <p className="text-sm text-muted">Account: {u.status}, <span className={u.signals >= 2 ? 'font-semibold text-error' : ''}>{u.signals} safety {u.signals === 1 ? 'signal' : 'signals'}</span></p>
                  <Actions id={u.id} undoLabel="Reinstate" options={[
                    { label: 'Suspend 7 days', outcome: 'Suspended 7 days' },
                    { label: 'Suspend 30 days', outcome: 'Suspended 30 days' },
                    { label: 'Ban permanently', outcome: 'Banned, ID and device blocked', danger: true },
                  ]} />
                </Item>
              ))}
            </Section>
          )}

          {tab === 'venues' && (
            <>
              <Section title="Approved venues" note="Public places only: cafes, parks in daylight, museums, malls, sports courts and event halls. Never homes, hotels or private rooms." tools={
                <label className="block max-w-xs"><span className="label">City</span>
                  <select className="field" value={city} onChange={e => setCity(e.target.value as CityKey)}>
                    {[...new Set(VENUES.map(v => v.city))].map(k => <option key={k} value={k}>{CITIES[k].name}</option>)}
                  </select>
                </label>
              }>
                <li className="card overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-rule text-muted"><tr><th className="p-3 font-semibold">Venue</th><th className="p-3 font-semibold">Type</th><th className="hidden p-3 font-semibold">Area</th><th className="p-3 font-semibold">Outings</th></tr></thead>
                    <tbody className="divide-y divide-rule">
                      {VENUES.filter(v => v.city === city).map(v => (
                        <tr key={v.id}>
                          <td className="p-3 font-semibold text-ink">{v.name}{v.partner && <span className="mt-1 block"><Badge tone="teal" icon="shield">Safe Venue partner</Badge></span>}</td>
                          <td className="p-3">{v.kind}</td><td className="hidden p-3">{v.area}</td><td className="p-3 whitespace-nowrap tabular-nums">{fmtHour(v.hours[0])} to {fmtHour(v.hours[1])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </li>
              </Section>
              <Section title="Suggested venues">
                {VENUE_SUGGESTIONS.map(v => (
                  <Item key={v.id}>
                    <p className="font-semibold text-ink">{v.name}<span className="font-normal text-muted">, {v.category}, suggested by {v.by}</span></p>
                    <p className="text-sm text-muted">Automatic check: {v.auto}</p>
                    <Actions id={v.id} options={[
                      { label: 'Approve', outcome: 'Approved', blocked: v.category === 'Lodging' ? 'Hotels and lodging are never allowed.' : undefined },
                      { label: 'Reject', outcome: 'Rejected' },
                    ]} />
                  </Item>
                ))}
              </Section>
            </>
          )}

          {tab === 'grievances' && (
            <Section title="Grievance log" note="Every complaint is logged with its outcome, as the IT Rules require. Appeals are answered within 7 days.">
              {GRIEVANCES.map(g => (
                <Item key={g.id}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <p className="min-w-0 flex-1"><span className="block font-semibold text-ink">{g.topic}</span><span className="text-sm text-muted">{g.id}, {g.at}, from {g.from}</span></p>
                    <Badge tone={g.status.startsWith('Open') ? 'marigold' : 'ok'}>{g.status}</Badge>
                  </div>
                </Item>
              ))}
            </Section>
          )}

          {tab === 'metrics' && (
            <section>
              <h2 className="mb-1 text-xl">Metrics</h2>
              <p className="mb-4 text-sm text-muted">Safety metrics are the first gate. Growth only counts once safety holds.</p>
              <dl className="grid gap-3">
                {METRICS.map(m => (
                  <div key={m.label} className="card p-4">
                    <dt className="text-sm text-muted">{m.label}</dt>
                    <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{m.value}</dd>
                    <dd className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted"><Badge tone={m.ok ? 'ok' : 'marigold'}>{m.ok ? 'On track' : 'Below target'}</Badge>Target: {m.target}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </div>
     </div>
    </div>
  );
}

function Section({ title, note, tools, children }: { title: string; note?: string; tools?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      {tools && <div className="mt-4">{tools}</div>}
      <ul className="mt-4 space-y-3">{children}</ul>
    </section>
  );
}

function Item({ children }: { children: React.ReactNode }) {
  return <li className="card space-y-3 p-4">{children}</li>;
}

function Fact({ k, v, bad = false }: { k: string; v: string; bad?: boolean }) {
  return <div><dt className="text-muted">{k}</dt><dd className={`font-semibold ${bad ? 'text-error' : 'text-ink'}`}>{v}</dd></div>;
}

/** Queue decision buttons; the outcome lives in state.decisions so it survives reloads and shows in every tab. */
function Actions({ id, options, undoLabel = 'Undo' }: { id: string; options: Option[]; undoLabel?: string }) {
  const { decisions } = useDemo();
  const done = decisions[id];
  if (done) return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <Badge tone="teal" icon="check">{done}</Badge>
      <button type="button" className="link" onClick={() => undo(id)}>{undoLabel}</button>
    </p>
  );
  const blocked = options.filter(o => o.blocked);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <button key={o.label} type="button" className={`${o.danger ? 'btn-sos' : 'btn-ghost'} min-h-10`} disabled={!!o.blocked} onClick={() => decide(id, o.outcome)}>{o.label}</button>
        ))}
      </div>
      {blocked.map(o => <p key={o.label} className="text-sm text-error">{o.label} is off: {o.blocked}</p>)}
    </div>
  );
}
