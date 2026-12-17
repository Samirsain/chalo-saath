'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { CompanionCard } from '@/components/companion-card';
import { Icon } from '@/components/icons';
import { Empty } from '@/components/ui';
import { ACTIVITIES, ACTIVITY_KEYS, CITIES, type ActivityKey, type CityKey, type Companion } from '@/lib/data';
import { inr } from '@/lib/format';
import { update, useDemo } from '@/lib/store';

const LANGS = ['Hindi', 'English', 'Rajasthani', 'Marwari', 'Punjabi', 'Urdu'];

export function Explore({ companions, initialCity, initialActivity, covers }: { companions: Companion[]; initialCity: string; initialActivity: string; covers: Record<string, string> }) {
  const { blocked, waitlist, signedIn } = useDemo();
  const [city, setCity] = useState<CityKey>(initialCity in CITIES ? (initialCity as CityKey) : 'jaipur');
  const [activity, setActivity] = useState<ActivityKey | ''>(ACTIVITY_KEYS.includes(initialActivity as ActivityKey) ? (initialActivity as ActivityKey) : '');
  const [lang, setLang] = useState('');
  const [maxRate, setMaxRate] = useState(1000);
  const [minRating, setMinRating] = useState(0);
  const [gender, setGender] = useState('');
  const [sort, setSort] = useState<'rating' | 'outings' | 'price'>('rating');
  const [sheet, setSheet] = useState(false);

  const rateOf = (c: Companion) => (activity ? c.activities[activity] : Math.min(...Object.values(c.activities)));
  const inCity = companions.filter(c => c.city === city);
  const results = companions
    .filter(c => c.city === city && !blocked.includes(c.id))
    .filter(c => !activity || c.activities[activity] != null)
    .filter(c => !lang || c.languages.includes(lang))
    .filter(c => (rateOf(c) ?? 0) <= maxRate)
    .filter(c => c.rating >= minRating)
    .filter(c => !gender || c.gender === gender)
    .sort((a, b) => (sort === 'rating' ? b.rating - a.rating : sort === 'outings' ? b.outings - a.outings : (rateOf(a) ?? 0) - (rateOf(b) ?? 0)));

  const status = CITIES[city].status;
  const onList = waitlist.includes(city);

  const filters = (
    <div className="space-y-5">
      <Field label="City">
        <select className="field" value={city} onChange={e => setCity(e.target.value as CityKey)}>
          {(Object.keys(CITIES) as CityKey[]).map(k => <option key={k} value={k}>{CITIES[k].name}</option>)}
        </select>
      </Field>
      <Field label="Activity">
        <select className="field" value={activity} onChange={e => setActivity(e.target.value as ActivityKey | '')}>
          <option value="">Any activity</option>
          {ACTIVITY_KEYS.map(k => <option key={k} value={k}>{ACTIVITIES[k].label}</option>)}
        </select>
      </Field>
      <Field label="Language">
        <select className="field" value={lang} onChange={e => setLang(e.target.value)}>
          <option value="">Any language</option>
          {LANGS.map(l => <option key={l}>{l}</option>)}
        </select>
      </Field>
      <Field label={`Up to ${inr(maxRate)} an hour`}>
        <input type="range" min={250} max={1000} step={50} value={maxRate} onChange={e => setMaxRate(+e.target.value)} className="w-full accent-teal" />
      </Field>
      <Field label="Rating">
        <select className="field" value={minRating} onChange={e => setMinRating(+e.target.value)}>
          <option value={0}>Any rating</option><option value={4.5}>4.5 and above</option><option value={4.8}>4.8 and above</option>
        </select>
      </Field>
      <Field label="Companion (optional)">
        <select className="field" value={gender} onChange={e => setGender(e.target.value)}>
          <option value="">No preference</option><option>Woman</option><option>Man</option>
        </select>
      </Field>
    </div>
  );

  return (
    <div className="wrap pt-6 pb-(--section-gap)">
      {/* Catalogue: one line of heading, then the companions lead */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-display-s">Companions in {CITIES[city].name}</h1>
          <p className="lead mt-3 text-ink-2">{activity ? ACTIVITIES[activity].label : 'All activities'}, {results.length} verified {results.length === 1 ? 'companion' : 'companions'}</p>
          {!signedIn && <p className="mt-1 text-sm text-muted">Sign in to see photos. Profiles show first names only.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            Sort
            <select className="field w-auto" value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
              <option value="rating">Rating</option><option value="outings">Completed outings</option><option value="price">Price</option>
            </select>
          </label>
          <button type="button" className="btn-ghost" onClick={() => setSheet(true)}><Icon name="filter" className="size-4" />Filters</button>
        </div>
      </div>

      {status === 'pilot' && (
        <p className="mb-8 rounded-lg bg-marigold-50 p-4 text-marigold-ink">{CITIES[city].name} is an invite-only pilot. You can browse, and bookings need an invite from our team.</p>
      )}

      <div className="grid gap-x-(--gap-columns) gap-y-10">
        <aside className="hidden h-fit border-t-[3px] border-deep pt-6" aria-label="Filters">{filters}</aside>

        {status === 'waitlist' ? (
          <div className="card grid items-center gap-6 p-5">
            <Image src="/images/explore-city-coming-soon.webp" alt="A crane lowering a verified-companion pin onto a city map" width={800} height={800} sizes="(min-width: 640px) 288px, 80vw" className="mx-auto w-full max-w-72 rounded-xl" />
            <div>
              <h2 className="text-2xl">We’re verifying companions in {CITIES[city].name}</h2>
              <p className="mt-2 text-muted">Every companion is reviewed by our team before going live, so new cities open slowly. Join the waitlist and we’ll tell you when {CITIES[city].name} opens.</p>
              <button className="btn-primary mt-5" disabled={onList} onClick={() => update(s => ({ waitlist: [...s.waitlist, city] }))}>
                {onList ? 'You’re on the waitlist' : 'Join the waitlist'}
              </button>
            </div>
          </div>
        ) : inCity.length === 0 ? (
          <Empty icon="user" title={`Companions are joining in ${CITIES[city].name}`}>Every profile is reviewed by a person before it goes live. Check back soon, or <Link className="link" href="/companions/join">become a companion</Link>.</Empty>
        ) : results.length === 0 ? (
          <Empty icon="filter" title="No companions match these filters">Try another activity, language or price.</Empty>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule" aria-label="Companions">
            {results.map(c => <li key={c.id}><CompanionCard c={c} focus={activity || undefined} cover={covers[c.id]} /></li>)}
          </ul>
        )}
      </div>

      {sheet && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close filters" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[85vh] max-w-(--container) overflow-y-auto rounded-t-2xl bg-surface p-5 pb-8">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-rule" />
            {filters}
            <button className="btn-primary mt-6 w-full" onClick={() => setSheet(false)}>Show {results.length} results</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}
