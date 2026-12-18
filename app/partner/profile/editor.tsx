'use client';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { ACTIVITIES, ACTIVITY_KEYS, LANGUAGES, RATE_RANGE, VENUES, companion, type ActivityKey } from '@/lib/data';
import { checkMessage, CLOSE_HOUR, fmtHour, OPEN_HOUR } from '@/lib/rules';
import { update, useDemo } from '@/lib/store';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);

/** Everything a companion can change about their listing. Saved in one go. */
export function ProfileEditor() {
  const { profile, me: ids } = useDemo();
  const me = companion(ids.companion)!;
  const cityVenues = VENUES.filter(v => v.city === me.city);
  const [bio, setBio] = useState(profile.bio);
  const [langs, setLangs] = useState(profile.languages);
  const [rates, setRates] = useState(profile.rates);
  const [avail, setAvail] = useState(profile.availability);
  const [minOutings, setMinOutings] = useState(profile.minOutings);
  const [venues, setVenues] = useState(profile.venues ?? cityVenues.map(v => v.id));
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const bioCheck = checkMessage(bio);
  const badRate = (Object.entries(rates) as [ActivityKey, number][]).find(([, r]) => r < RATE_RANGE.min || r > RATE_RANGE.max);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problem = bioCheck.action === 'block' ? 'Your bio can’t be saved as it is. See the note under it.'
      : Object.keys(rates).length === 0 ? 'Choose at least one activity and its rate.'
      : badRate ? `${ACTIVITIES[badRate[0]].label}: the rate must be ${RATE_RANGE.min} to ${RATE_RANGE.max} rupees.`
      : venues.length === 0 ? 'Choose at least one venue you accept.' : '';
    if (problem) return setNote({ ok: false, text: problem });
    setBusy(true);
    // All venues ticked is saved as "any", so venues added later are included
    const ok = await update(s => ({ profile: { ...s.profile, bio: bio.trim(), languages: langs, rates, availability: avail, minOutings, venues: venues.length === cityVenues.length ? undefined : venues } }));
    setBusy(false);
    setNote(ok ? { ok, text: 'Saved' } : { ok, text: 'Not saved. Please try again.' });
  }

  return (
    <form onSubmit={save} onChange={() => setNote(null)} noValidate className="divide-y divide-rule px-(--gutter)">
      <Section title="Bio" note="What an outing with you is like. No contact details, social handles or links.">
        <textarea className="field min-h-28 py-2" value={bio} maxLength={400} onChange={e => setBio(e.target.value)} aria-label="Bio" aria-describedby="bio-left" />
        <p id="bio-left" className="mt-1 text-right text-xs text-muted tabular-nums">{bio.length} of 400</p>
        {bioCheck.action !== 'send' && <p role="alert" className={`mt-2 text-sm ${bioCheck.action === 'block' ? 'text-error' : 'text-marigold-ink'}`}>{bioCheck.reason}</p>}
      </Section>

      <Section title="Languages" note="Customers filter by language in Explore.">
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map(l => (
            <label key={l} className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-inset transition-colors duration-(--dur-micro) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${langs.includes(l) ? 'bg-teal text-accent-ink ring-teal' : 'bg-surface text-ink ring-edge hover:bg-paper-2'}`}>
              <input type="checkbox" className="sr-only" checked={langs.includes(l)} onChange={e => setLangs(x => (e.target.checked ? [...x, l] : x.filter(y => y !== l)))} />
              {langs.includes(l) && <Icon name="check" className="pop size-4" />}{l}
            </label>
          ))}
        </div>
      </Section>

      <Section title="Activities and hourly rates" note={`Rates between ₹${RATE_RANGE.min} and ₹${RATE_RANGE.max} an hour.`}>
        <ul className="divide-y divide-rule">
          {ACTIVITY_KEYS.map(k => {
            const on = rates[k] != null;
            return (
              <li key={k} className="flex min-h-14 flex-wrap items-center gap-3">
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5" checked={on} onChange={e => setRates(r => { const n = { ...r }; if (e.target.checked) n[k] = 400; else delete n[k]; return n; })} />
                  <span className="font-semibold text-ink">{ACTIVITIES[k].label}</span>
                </label>
                {on && (
                  <label className="enter flex items-center gap-2 text-sm text-muted">₹
                    <input type="number" inputMode="numeric" className="field w-24 tabular-nums" min={RATE_RANGE.min} max={RATE_RANGE.max} step={50} value={rates[k]} onChange={e => setRates(r => ({ ...r, [k]: +e.target.value }))} aria-label={`${ACTIVITIES[k].label} rate per hour`} />/hr
                  </label>
                )}
              </li>
            );
          })}
        </ul>
        {badRate && <p role="alert" className="mt-2 text-sm text-error">{ACTIVITIES[badRate[0]].label}: rates must be between ₹{RATE_RANGE.min} and ₹{RATE_RANGE.max}.</p>}
      </Section>

      <Section title="Weekly hours" note="Bookings only fall inside these hours, and always between 8am and 10pm.">
        <ul className="space-y-2">
          {DAYS.map((d, i) => {
            const h = avail[i];
            const set = (v: [number, number] | null) => setAvail(a => a.map((x, j) => (j === i ? v : x)));
            return (
              <li key={d} className="flex min-h-12 items-center gap-3">
                <label className="flex min-h-11 w-20 cursor-pointer items-center gap-2 font-semibold text-ink">
                  <input type="checkbox" className="size-5" checked={!!h} onChange={e => set(e.target.checked ? [10, 18] : null)} />{d}
                </label>
                {h ? (
                  <span className="enter flex items-center gap-2 text-sm">
                    <select className="field w-24" value={h[0]} onChange={e => set([+e.target.value, Math.max(+e.target.value + 1, h[1])])} aria-label={`${d} from`}>{HOURS.slice(0, -1).map(x => <option key={x} value={x}>{fmtHour(x)}</option>)}</select>
                    to
                    <select className="field w-24" value={h[1]} onChange={e => set([h[0], +e.target.value])} aria-label={`${d} to`}>{HOURS.filter(x => x > h[0]).map(x => <option key={x} value={x}>{fmtHour(x)}</option>)}</select>
                  </span>
                ) : <span className="text-sm text-muted">Off</span>}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Who and where" note="You’re always free to decline. These settings simply stop requests you’d never accept.">
        <label className="block max-w-sm"><span className="label">Customers I accept</span>
          <select className="field" value={minOutings} onChange={e => setMinOutings(+e.target.value)}>
            <option value={0}>Any customer</option>
            <option value={1}>With at least 1 completed outing</option>
            <option value={3}>With at least 3 completed outings</option>
          </select>
        </label>
        <fieldset className="mt-5">
          <legend className="label">Venues I accept</legend>
          <div className="grid">
            {cityVenues.map(v => (
              <label key={v.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
                <input type="checkbox" className="size-5 shrink-0" checked={venues.includes(v.id)} onChange={e => setVenues(x => (e.target.checked ? [...x, v.id] : x.filter(y => y !== v.id)))} />
                <span>{v.name}<span className="text-muted">, {v.kind.toLowerCase()}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <div className="sticky bottom-[calc(var(--tabbar)+env(safe-area-inset-bottom))] -mx-(--gutter) flex items-center gap-3 border-t border-rule bg-paper px-(--gutter) py-3">
        <button className="btn-primary shrink-0" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        {note && <p role={note.ok ? 'status' : 'alert'} className={`enter flex items-center gap-1.5 text-sm font-semibold ${note.ok ? 'text-success' : 'text-error'}`}>{note.ok && <Icon name="check" className="pop size-4" />}{note.text}</p>}
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="py-6">
      <h2 className="text-title">{title}</h2>
      {note && <p className="mt-1 mb-3 text-sm text-muted">{note}</p>}
      {children}
    </section>
  );
}
