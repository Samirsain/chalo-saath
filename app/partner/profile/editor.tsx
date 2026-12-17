'use client';
import { useState } from 'react';
import { Badge } from '@/components/ui';
import { ACTIVITIES, ACTIVITY_KEYS, RATE_RANGE, VENUES, companion, type ActivityKey } from '@/lib/data';
import { NewPost, PostGrid, ProfilePicture } from '@/components/profile';
import { MAX_POSTS } from '@/lib/media';
import { checkMessage, CLOSE_HOUR, fmtHour, OPEN_HOUR } from '@/lib/rules';
import { update, useDemo } from '@/lib/store';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);

export function ProfileEditor() {
  const { profile, media, photo, me: ids } = useDemo();
  const posts = (media ?? []).filter(p => p.kind === 'post');
  const pendingFace = (media ?? []).find(p => p.kind === 'avatar' && p.status === 'in_review')?.url;
  const shown = posts.filter(p => p.status !== 'rejected').length;
  const me = companion(ids.companion)!;
  const cityVenues = VENUES.filter(v => v.city === me.city);
  const [bio, setBio] = useState(profile.bio);
  const [rates, setRates] = useState(profile.rates);
  const [avail, setAvail] = useState(profile.availability);
  const [minOutings, setMinOutings] = useState(profile.minOutings);
  const [venues, setVenues] = useState(profile.venues ?? cityVenues.map(v => v.id));
  const [saved, setSaved] = useState('');
  const bioCheck = checkMessage(bio);
  const badRate = (Object.entries(rates) as [ActivityKey, number][]).find(([, r]) => r < RATE_RANGE.min || r > RATE_RANGE.max);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (bioCheck.action === 'block' || badRate || Object.keys(rates).length === 0) return;
    update(s => ({ profile: { ...s.profile, bio, rates, availability: avail, minOutings, venues, bioPending: bio !== s.profile.bio || s.profile.bioPending } }));
    setSaved(bio !== profile.bio ? 'Saved. Your new bio goes live after a person reviews it, usually within a few hours.' : 'Saved.');
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <h1 className="text-2xl">Your profile</h1>

      <Section title="Profile picture and posts" note={`A clear, recent photo of your face, and 3 to ${MAX_POSTS} posts: fully clothed, in a normal setting. A person checks each one before customers see it.`}>
        <div className="mb-4 flex items-center gap-4">
          <ProfilePicture name={me.name} tint={me.tint} src={photo} pending={pendingFace} own />
          <p className="text-sm text-muted">Tap your picture to change it.</p>
        </div>
        <PostGrid posts={posts} name={me.name} own empty={<p className="rounded-lg bg-paper-2 p-4 text-sm text-muted">No posts yet.</p>} />
        <div className="mt-3"><NewPost count={posts.length} /></div>
        {shown < 3 && <p className="mt-3 text-sm text-marigold-ink">Add at least {3 - shown} more {3 - shown === 1 ? 'post' : 'posts'} before your profile can go live.</p>}
      </Section>

      <Section title="Bio" note="No contact details, social handles or links. Every change is reviewed before it shows.">
        <textarea className="field min-h-28 py-2" value={bio} maxLength={400} onChange={e => { setBio(e.target.value); setSaved(''); }} aria-label="Bio" />
        {bioCheck.action !== 'send' && <p role="alert" className={`mt-2 text-sm ${bioCheck.action === 'block' ? 'text-error' : 'text-marigold-ink'}`}>{bioCheck.reason}</p>}
        {profile.bioPending && <p className="mt-2"><Badge tone="marigold" icon="clock">Latest bio in review</Badge></p>}
      </Section>

      <Section title="Activities and hourly rates" note={`Rates between ₹${RATE_RANGE.min} and ₹${RATE_RANGE.max} an hour in Jaipur.`}>
        <ul className="space-y-2">
          {ACTIVITY_KEYS.map(k => {
            const on = rates[k] != null;
            return (
              <li key={k} className="flex flex-wrap items-center gap-3 rounded-xl border border-rule p-3">
                <label className="flex flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-4 accent-teal" checked={on} onChange={e => setRates(r => { const n = { ...r }; if (e.target.checked) n[k] = 400; else delete n[k]; return n; })} />
                  <span className="font-semibold text-ink">{ACTIVITIES[k].label}</span>
                </label>
                {on && (
                  <label className="flex items-center gap-2 text-sm text-muted">₹
                    <input type="number" className="field min-h-10 w-24" min={RATE_RANGE.min} max={RATE_RANGE.max} step={50} value={rates[k]} onChange={e => setRates(r => ({ ...r, [k]: +e.target.value }))} aria-label={`${ACTIVITIES[k].label} rate per hour`} />/hr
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
              <li key={d} className="flex flex-wrap items-center gap-3">
                <label className="flex w-24 cursor-pointer items-center gap-2 font-semibold text-ink">
                  <input type="checkbox" className="size-4 accent-teal" checked={!!h} onChange={e => set(e.target.checked ? [10, 18] : null)} />{d}
                </label>
                {h ? (
                  <span className="flex items-center gap-2 text-sm">
                    <select className="field min-h-10 w-24" value={h[0]} onChange={e => set([+e.target.value, Math.max(+e.target.value + 1, h[1])])} aria-label={`${d} from`}>{HOURS.slice(0, -1).map(x => <option key={x} value={x}>{fmtHour(x)}</option>)}</select>
                    to
                    <select className="field min-h-10 w-24" value={h[1]} onChange={e => set([h[0], +e.target.value])} aria-label={`${d} to`}>{HOURS.filter(x => x > h[0]).map(x => <option key={x} value={x}>{fmtHour(x)}</option>)}</select>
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
            <option value={0}>Any verified customer</option>
            <option value={1}>Verified, with at least 1 completed outing</option>
            <option value={3}>Verified, with at least 3 completed outings</option>
          </select>
        </label>
        <fieldset className="mt-5">
          <legend className="label">Venues I accept</legend>
          <div className="grid gap-2">
            {cityVenues.map(v => (
              <label key={v.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-teal" checked={venues.includes(v.id)} onChange={e => setVenues(x => (e.target.checked ? [...x, v.id] : x.filter(y => y !== v.id)))} />
                {v.name}<span className="text-muted">, {v.kind}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <div className="sticky bottom-[calc(var(--tabbar)+env(safe-area-inset-bottom))] -mx-4 flex flex-wrap items-center gap-3 border-t border-rule bg-paper px-4 py-3">
        <button className="btn-primary" disabled={bioCheck.action === 'block' || !!badRate}>Save changes</button>
        {saved && <p role="status" className="text-sm text-success">{saved}</p>}
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-xl">{title}</h2>
      {note && <p className="mt-1 mb-4 text-sm text-muted">{note}</p>}
      {children}
    </section>
  );
}
