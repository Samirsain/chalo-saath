import Image from 'next/image';
import Link from 'next/link';
import { Badge, Empty } from '@/components/ui';
import { ACTIVITIES, CITIES, STATUS_LABEL, placeLine, placeOf, type ActivityKey, type CityKey, type Status } from '@/lib/data';
import { adminDb, keyProblem } from '@/lib/admin-db';
import { adminLogout, decideReport, resolveSos, reviewPhoto, setCompanionLive } from './actions';

export const metadata = { title: 'Admin console' };
export const dynamic = 'force-dynamic'; // always the live queues

type Row = Record<string, unknown>;
const TABS = [['safety', 'Reports and SOS'], ['photos', 'Photos'], ['companions', 'Companions'], ['bookings', 'Bookings'], ['overview', 'Overview']] as const;
type Tab = (typeof TABS)[number][0];
const at = (t: unknown) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(String(t)));
const age = (dob: unknown) => (dob ? Math.floor((Date.now() - Date.parse(String(dob))) / 31_557_600_000) : null);

export default async function Admin({ searchParams }: PageProps<'/admin'>) {
  const asked = (await searchParams).tab;
  const tab: Tab = TABS.some(([k]) => k === asked) ? (asked as Tab) : 'safety';
  const db = adminDb();

  if (!db) return (
    <Shell tab={tab} counts={{}}>
      <Empty icon="lock" title="Connect the database">{keyProblem()} In Vercel, open Settings, Environment Variables, set SUPABASE_SERVICE_ROLE_KEY to the service_role key from Supabase (Project Settings, API Keys), then redeploy. It stays on the server.</Empty>
    </Shell>
  );

  // ponytail: whole-table reads, fine for the first cities; page and filter in SQL once these reach thousands
  const results = await Promise.all([
    db.from('reports').select('*').order('created_at', { ascending: false }),
    db.from('sos_events').select('*').order('created_at', { ascending: false }),
    db.from('companions').select('id, name, city, dob, gender, activities, bio, live, user_id, outings, rating, created_at').order('created_at', { ascending: false }),
    db.from('customers').select('id, name, created_at'),
    db.from('bookings').select('id, customer_id, companion_id, activity, venue_id, place_name, place_area, place_lng, place_lat, start_at, hours, rate, status, created_at').order('created_at', { ascending: false }).limit(50),
    db.from('media').select('*').eq('status', 'in_review').order('created_at'),
  ]);
  const [{ data: reports }, { data: sos }, { data: comps }, { data: custs }, { data: bookings }, { data: photos }] = results;
  const failed = results.find(r => r.error)?.error;
  if (failed) return (
    <Shell tab={tab} counts={{}}>
      <Empty icon="lock" title="The database refused the admin key">{failed.message}. Check SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy.</Empty>
    </Shell>
  );
  const queue = (photos ?? []) as Row[];
  const names = new Map<string, string>([...((comps ?? []) as Row[]), ...((custs ?? []) as Row[])].map(r => [r.id as string, String(r.name)]));
  const nameOf = (id: unknown) => names.get(String(id)) ?? String(id);
  const openReports = ((reports ?? []) as Row[]).filter(r => r.status === 'open');
  const openSos = ((sos ?? []) as Row[]).filter(e => !e.resolved_at);
  const people = ((comps ?? []) as Row[]).filter(c => c.user_id); // real sign-ups; the hidden sample profiles have no login
  const pending = people.filter(c => !c.live);
  const live = people.filter(c => c.live);

  return (
    <Shell tab={tab} counts={{ safety: openReports.length + openSos.length, photos: queue.length, companions: pending.length }}>
      {tab === 'safety' && (
        <div className="space-y-8">
          <Section title="SOS alerts" note="Call the person first, then 112 if they don’t answer.">
            {openSos.length === 0 ? <Empty icon="check" title="No open SOS alerts" /> : openSos.map(e => (
              <Item key={e.id as string}>
                <p className="flex flex-wrap items-center gap-2 font-semibold text-error-700"><Badge tone="sos" icon="sos">SOS</Badge>{nameOf(e.by_id)}, booking {String(e.booking_id)}</p>
                <ul className="text-sm text-ink-2">{((e.timeline as string[]) ?? []).map((t, i) => <li key={i}>{t}</li>)}</ul>
                <form action={resolveSos}><input type="hidden" name="id" value={e.id as string} /><button className="btn-primary min-h-10">Confirmed safe</button></form>
              </Item>
            ))}
          </Section>
          <Section title="Open reports" note="Hiding a companion removes them from Explore at once.">
            {openReports.length === 0 ? <Empty icon="check" title="No open reports" /> : openReports.map(r => (
              <Item key={r.id as string}>
                <p className="font-semibold text-ink">{String(r.category)}</p>
                <p className="text-sm text-muted">{nameOf(r.by_id)} reported {nameOf(r.against_id)}, booking {String(r.booking_id)}, {at(r.created_at)}</p>
                {r.detail ? <p className="text-sm text-ink-2">{String(r.detail)}</p> : null}
                <form action={decideReport} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={r.id as string} />
                  <input type="hidden" name="against" value={r.against_id as string} />
                  <button name="outcome" value="warn" className="btn-ghost min-h-10">Warn</button>
                  {String(r.against_id).startsWith('c-') && <button name="outcome" value="hide" className="btn-sos min-h-10">Hide companion</button>}
                  <button name="outcome" value="dismiss" className="btn-ghost min-h-10">Dismiss</button>
                </form>
              </Item>
            ))}
          </Section>
        </div>
      )}

      {tab === 'photos' && (
        <Section title="Photos waiting for review" note="Approve only clear, fully clothed photos in a normal setting, with no contact details. Oldest first.">
          {queue.length === 0 ? <Empty icon="check" title="No photos waiting" /> : (
            <li className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {queue.map(m => (
                <div key={m.id as string} className="card overflow-hidden">
                  <span className="relative block aspect-square bg-cream"><Image src={m.url as string} alt={`${m.kind === 'avatar' ? 'Profile picture' : 'Post'} from ${nameOf(m.owner_id)}`} fill sizes="300px" className="object-cover" /></span>
                  <div className="space-y-2 p-3">
                    <p className="text-sm font-semibold text-ink">{nameOf(m.owner_id)}, {m.kind === 'avatar' ? 'profile picture' : 'post'}</p>
                    {m.caption ? <p className="text-sm text-ink-2">{String(m.caption)}</p> : null}
                    <form action={reviewPhoto} className="flex gap-2">
                      <input type="hidden" name="id" value={m.id as string} />
                      <button name="status" value="approved" className="btn-primary min-h-10 flex-1">Approve</button>
                      <button name="status" value="rejected" className="btn-ghost min-h-10">Reject</button>
                    </form>
                  </div>
                </div>
              ))}
            </li>
          )}
        </Section>
      )}

      {tab === 'companions' && (
        <div className="space-y-8">
          <Section title="Waiting for approval" note="Check the name, age, bio and rates. Approving puts the profile in Explore.">
            {pending.length === 0 ? <Empty icon="check" title="No one waiting" /> : pending.map(c => <Person key={c.id as string} c={c} />)}
          </Section>
          <Section title="Live companions">
            {live.length === 0 ? <Empty icon="user" title="No live companions yet" /> : live.map(c => <Person key={c.id as string} c={c} />)}
          </Section>
        </div>
      )}

      {tab === 'bookings' && (
        <Section title="Latest bookings" note="The 50 most recent.">
          {(bookings ?? []).length === 0 ? <Empty icon="calendar" title="No bookings yet" /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted"><tr>{['Booking', 'Customer', 'Companion', 'Activity', 'When', 'Where', 'Amount', 'Status'].map(h => <th key={h} className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-rule">
                  {((bookings ?? []) as Row[]).map(b => (
                    <tr key={b.id as string}>
                      <td className="py-2 pr-4 tabular-nums">{String(b.id)}</td>
                      <td className="py-2 pr-4">{nameOf(b.customer_id)}</td>
                      <td className="py-2 pr-4">{nameOf(b.companion_id)}</td>
                      <td className="py-2 pr-4">{ACTIVITIES[b.activity as ActivityKey]?.short ?? String(b.activity)}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">{at(b.start_at)}</td>
                      <td className="min-w-40 py-2 pr-4">{b.place_name ? <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${b.place_lat},${b.place_lng}`}>{placeLine({ name: String(b.place_name), area: String(b.place_area ?? '') })}</a> : placeOf({ venueId: String(b.venue_id) }).name}</td>
                      <td className="py-2 pr-4 tabular-nums">₹{Number(b.rate) * Number(b.hours)}</td>
                      <td className="py-2 pr-4">{STATUS_LABEL[b.status as Status] ?? String(b.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      {tab === 'overview' && (
        <dl className="card grid grid-cols-2 divide-rule md:grid-cols-4 [&>div]:border-rule [&>div]:p-5 max-md:[&>div:nth-child(-n+2)]:border-b max-md:[&>div:nth-child(odd)]:border-r md:[&>div:not(:last-child)]:border-r">
          {([['Customers', (custs ?? []).length], ['Live companions', live.length], ['Waiting for approval', pending.length], ['Bookings shown', (bookings ?? []).length]] as const).map(([k, v]) => (
            <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{v}</dd></div>
          ))}
        </dl>
      )}
    </Shell>
  );
}

function Shell({ tab, counts, children }: { tab: Tab; counts: Partial<Record<Tab, number>>; children: React.ReactNode }) {
  return (
    <div className="bg-paper md:fixed md:inset-0 md:z-(--z-modal) md:overflow-y-auto">
      <div className="mx-auto max-w-6xl px-(--gutter) py-6 md:px-10 md:py-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl">Trust and safety</h1>
            <p className="mt-1 text-muted">Admin console. Live data from the database.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/" className="btn-ghost min-h-10">Back to app</Link>
            <form action={adminLogout}><button className="btn-ghost min-h-10">Sign out</button></form>
          </div>
        </header>
        <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-8">
          <nav aria-label="Admin sections" className="flex h-fit gap-1 overflow-x-auto pb-1 [scrollbar-width:none] md:sticky md:top-6 md:flex-col">
            {TABS.map(([k, label]) => (
              <Link key={k} href={`/admin?tab=${k}`} aria-current={tab === k ? 'page' : undefined}
                className={`flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-lg px-3 text-sm font-semibold whitespace-nowrap ${tab === k ? 'bg-teal text-accent-ink' : 'text-ink hover:bg-paper-2'}`}>
                {label}
                {!!counts[k] && <span className={`rounded-full px-1.5 text-xs tabular-nums ${tab === k ? 'bg-surface/25' : k === 'safety' ? 'bg-error text-accent-ink' : 'bg-marigold-50 text-marigold-ink'}`}>{counts[k]}</span>}
              </Link>
            ))}
          </nav>
          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <ul className="mt-4 space-y-3">{children}</ul>
    </section>
  );
}

function Item({ children }: { children: React.ReactNode }) {
  return <li className="card space-y-2 p-4">{children}</li>;
}

function Person({ c }: { c: Row }) {
  const acts = Object.entries((c.activities as Record<string, number>) ?? {});
  const years = age(c.dob);
  return (
    <Item>
      <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">{String(c.name)}{c.live ? <Badge icon="check">Live</Badge> : <Badge tone="marigold" icon="clock">Hidden</Badge>}</p>
      <p className="text-sm text-muted">{CITIES[c.city as CityKey]?.name ?? String(c.city)}{years ? `, age ${years}` : ''}{c.gender ? `, ${String(c.gender)}` : ''}, joined {at(c.created_at)}</p>
      <p className="text-sm text-ink-2">{c.bio ? String(c.bio) : 'No bio yet.'}</p>
      <p className="text-sm text-ink-2">{acts.length ? acts.map(([k, r]) => `${ACTIVITIES[k as ActivityKey]?.short ?? k} ₹${r}/hr`).join(', ') : 'No activities or rates yet, so they can’t be booked.'}</p>
      <form action={setCompanionLive}>
        <input type="hidden" name="id" value={c.id as string} />
        <input type="hidden" name="live" value={c.live ? 'false' : 'true'} />
        <button className={c.live ? 'btn-ghost min-h-10' : 'btn-primary min-h-10'} disabled={!c.live && acts.length === 0}>{c.live ? 'Hide from Explore' : 'Approve and go live'}</button>
      </form>
    </Item>
  );
}
