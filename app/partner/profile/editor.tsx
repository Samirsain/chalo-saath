'use client';
import { useEffect, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { Row } from '@/components/row';
import { ACTIVITIES, ACTIVITY_KEYS, LANGUAGES, RATE_RANGE, VENUES, companion, type ActivityKey, type State } from '@/lib/data';
import { inr } from '@/lib/format';
import { checkMessage, CLOSE_HOUR, fmtHour, OPEN_HOUR } from '@/lib/rules';
import { update, useDemo } from '@/lib/store';
import { useSteps, type Section } from '../steps';

type Profile = State['profile'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);
const FIELDS: Record<Section, (keyof Profile)[]> = { bio: ['bio'], languages: ['languages'], rates: ['rates'], hours: ['availability'], accept: ['minOutings', 'venues'] };
const ORDER: Section[] = ['bio', 'languages', 'rates', 'hours'];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const pick = (p: Profile, s: Section) => Object.fromEntries(FIELDS[s].map(k => [k, p[k]])) as Partial<Profile>;

/** A companion's details as a list of saved values. Each line opens its own small form; saving closes it, shows the new value, and for a new companion opens the next unfinished one. */
export function ProfileEditor({ open, onOpen }: { open: Section | ''; onOpen: (s: Section | '') => void }) {
  const { profile, me: ids } = useDemo();
  const { approved } = useSteps();
  const me = companion(ids.companion)!;
  const cityVenues = VENUES.filter(v => v.city === me.city && v.at);
  const [draft, setDraft] = useState<Profile>(profile);
  const [saved, setSaved] = useState<Section | ''>('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(''), 2500); return () => clearTimeout(t); }, [saved]);

  const set = (patch: Partial<Profile>) => { setDraft(d => ({ ...d, ...patch })); setErr(''); };
  const bioCheck = checkMessage(draft.bio);
  const venues = draft.venues ?? cityVenues.map(v => v.id);
  const dirty = (s: Section) => !same(pick(draft, s), pick(profile, s));
  const filled: Record<Section, boolean> = { bio: !!profile.bio.trim(), languages: profile.languages.length > 0, rates: Object.keys(profile.rates).length > 0, hours: profile.availability.some(Boolean), accept: true };
  const nextAfter = (s: Section) => (approved ? undefined : ORDER.find(o => o !== s && !filled[o]));

  function problem(s: Section): string {
    if (s === 'bio') return !draft.bio.trim() ? 'Write a line or two about yourself.' : bioCheck.action === 'block' ? bioCheck.reason : '';
    if (s === 'languages') return draft.languages.length ? '' : 'Choose at least one language.';
    if (s === 'hours') return draft.availability.some(Boolean) ? '' : 'Choose at least one day.';
    if (s === 'accept') return !draft.venues || venues.length ? '' : 'Choose at least one place, or allow any public place.';
    const rates = Object.entries(draft.rates) as [ActivityKey, number][];
    const bad = rates.find(([, r]) => !(r >= RATE_RANGE.min && r <= RATE_RANGE.max));
    return !rates.length ? 'Choose at least one activity.' : bad ? `${ACTIVITIES[bad[0]].label}: the rate must be ${inr(RATE_RANGE.min)} to ${inr(RATE_RANGE.max)}.` : '';
  }

  async function save(s: Section) {
    const p = problem(s);
    if (p) return setErr(p);
    setErr('');
    const patch = pick({ ...draft, bio: draft.bio.trim(), }, s);
    setBusy(true);
    const ok = await update(st => ({ profile: { ...st.profile, ...patch } }));
    setBusy(false);
    if (!ok) return setErr('Not saved. Check your connection and try again.');
    setDraft(d => ({ ...d, ...patch }));
    setSaved(s);
    onOpen(nextAfter(s) ?? '');
  }

  const summary: Record<Section, string> = {
    bio: profile.bio,
    languages: profile.languages.join(', '),
    rates: (Object.entries(profile.rates) as [ActivityKey, number][]).map(([k, r]) => `${ACTIVITIES[k].short} ${inr(r)}`).join(', '),
    hours: profile.availability.every(Boolean) ? 'Every day' : DAYS.filter((_, i) => profile.availability[i]).join(', '),
    accept: `${profile.minOutings ? `${profile.minOutings}+ outings` : 'Any customer'}, ${profile.venues ? `${profile.venues.length} ${profile.venues.length === 1 ? 'place' : 'places'}` : 'any public place'}`,
  };
  const row = (s: Section, icon: IconName, label: string) => ({
    icon, label, open: open === s, saved: saved === s && !dirty(s),
    value: dirty(s) && open !== s ? 'Not saved' : summary[s] || 'Add', tone: (dirty(s) && open !== s) || !filled[s] ? 'todo' as const : 'plain' as const,
    onToggle: () => { setErr(''); onOpen(open === s ? '' : s); },
  });
  const form = (s: Section, children: React.ReactNode) => (
    <form noValidate onSubmit={e => { e.preventDefault(); void save(s); }}>
      {children}
      {err && open === s && <p role="alert" className="enter mt-3 text-error">{err}</p>}
      <div className="mt-4 flex gap-2">
        <button className="btn-primary flex-1" disabled={busy || (filled[s] && !dirty(s))}>{busy ? 'Saving…' : filled[s] && !dirty(s) ? 'Saved' : nextAfter(s) ? 'Save and continue' : 'Save'}</button>
        {filled[s] && dirty(s) && <button type="button" className="btn-ghost" disabled={busy} onClick={() => { setDraft(d => ({ ...d, ...pick(profile, s) })); setErr(''); onOpen(''); }}>Cancel</button>}
      </div>
    </form>
  );

  return (
    <div className="divide-y divide-rule border-b border-rule">
      <Row {...row('bio', 'user', 'Bio')}>{form('bio', <>
        <textarea className="field min-h-28 py-2 text-base" value={draft.bio} maxLength={400} onChange={e => set({ bio: e.target.value })} aria-label="Bio" aria-describedby="bio-left" placeholder="What an outing with you is like" />
        <p id="bio-left" className="mt-1 flex justify-between gap-3 text-xs text-muted"><span>No contact details, handles or links.</span><span className="tabular-nums">{draft.bio.length} of 400</span></p>
        {bioCheck.action === 'flag' && <p className="mt-2 text-marigold-ink">{bioCheck.reason}</p>}
      </>)}</Row>

      <Row {...row('languages', 'chat', 'Languages')}>{form('languages', (
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map(l => {
            const on = draft.languages.includes(l);
            return (
              <label key={l} className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 font-semibold ring-1 ring-inset transition-colors duration-(--dur-micro) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${on ? 'bg-teal text-accent-ink ring-teal' : 'bg-surface text-ink ring-edge hover:bg-paper-2'}`}>
                <input type="checkbox" className="sr-only" checked={on} onChange={() => set({ languages: on ? draft.languages.filter(y => y !== l) : [...draft.languages, l] })} />
                {on && <Icon name="check" className="pop size-4" />}{l}
              </label>
            );
          })}
        </div>
      ))}</Row>

      <Row {...row('rates', 'wallet', 'Rates')}>{form('rates', <>
        <p>Your price for one hour, {inr(RATE_RANGE.min)} to {inr(RATE_RANGE.max)}.</p>
        <ul className="mt-1 divide-y divide-rule">
          {ACTIVITY_KEYS.map(k => {
            const on = draft.rates[k] != null;
            return (
              <li key={k} className="flex min-h-14 items-center gap-3">
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 text-base text-ink">
                  <input type="checkbox" className="size-5" checked={on} onChange={e => { const n = { ...draft.rates }; if (e.target.checked) n[k] = 400; else delete n[k]; set({ rates: n }); }} />{ACTIVITIES[k].label}
                </label>
                {on && <label className="enter flex items-center gap-1.5 text-muted">₹<input type="number" inputMode="numeric" className="field w-22 text-base tabular-nums" min={RATE_RANGE.min} max={RATE_RANGE.max} step={50} value={draft.rates[k] || ''} onChange={e => set({ rates: { ...draft.rates, [k]: +e.target.value } })} aria-label={`${ACTIVITIES[k].label} rate per hour`} /></label>}
              </li>
            );
          })}
        </ul>
      </>)}</Row>

      <Row {...row('hours', 'clock', 'Weekly hours')}>{form('hours', (
        <ul>
          {DAYS.map((d, i) => {
            const h = draft.availability[i];
            const put = (v: [number, number] | null) => set({ availability: draft.availability.map((x, j) => (j === i ? v : x)) });
            return (
              <li key={d} className="flex min-h-12 items-center gap-3">
                <label className="flex min-h-11 w-20 cursor-pointer items-center gap-2 text-base text-ink"><input type="checkbox" className="size-5" checked={!!h} onChange={e => put(e.target.checked ? [10, 18] : null)} />{d}</label>
                {h ? (
                  <span className="enter flex flex-1 items-center gap-2">
                    <select className="field flex-1" value={h[0]} onChange={e => put([+e.target.value, Math.max(+e.target.value + 1, h[1])])} aria-label={`${d} from`}>{HOURS.slice(0, -1).map(x => <option key={x} value={x}>{fmtHour(x)}</option>)}</select>
                    to
                    <select className="field flex-1" value={h[1]} onChange={e => put([h[0], +e.target.value])} aria-label={`${d} to`}>{HOURS.filter(x => x > h[0]).map(x => <option key={x} value={x}>{fmtHour(x)}</option>)}</select>
                  </span>
                ) : <span className="text-muted">Off</span>}
              </li>
            );
          })}
        </ul>
      ))}</Row>

      <Row {...row('accept', 'pin', 'Who and where')}>{form('accept', <>
        <label className="block"><span className="label">Customers I accept</span>
          <select className="field text-base" value={draft.minOutings} onChange={e => set({ minOutings: +e.target.value })}>
            <option value={0}>Any customer</option><option value={1}>With at least 1 completed outing</option><option value={3}>With at least 3 completed outings</option>
          </select>
        </label>
        <fieldset className="mt-4">
          <legend className="label">Where I meet</legend>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-ink">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={!draft.venues} disabled={!cityVenues.length} onChange={e => set({ venues: e.target.checked ? undefined : cityVenues.map(v => v.id) })} />
            <span>Any public place the customer picks<span className="block text-muted">You see it on a map, with their note, before you accept.</span></span>
          </label>
          {draft.venues && <p className="enter mt-2">Only these places:</p>}
          {draft.venues && cityVenues.map(v => (
            <label key={v.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-ink">
              <input type="checkbox" className="size-5 shrink-0" checked={venues.includes(v.id)} onChange={e => set({ venues: e.target.checked ? [...venues, v.id] : venues.filter(y => y !== v.id) })} />
              <span>{v.name}<span className="text-muted">, {v.kind.toLowerCase()}</span></span>
            </label>
          ))}
        </fieldset>
      </>)}</Row>
    </div>
  );
}
