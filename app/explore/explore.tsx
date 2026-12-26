'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { CityChoice } from '@/components/city';
import { CompanionCard } from '@/components/companion-card';
import { LoadFailed } from '@/components/companion-loader';
import { Gate, Skeleton } from '@/components/gate';
import { Icon } from '@/components/icons';
import { Empty } from '@/components/ui';
import { ACTIVITIES, ACTIVITY_KEYS, CITIES, LANGUAGES, type ActivityKey, type CityKey, type Companion } from '@/lib/data';
import { getCompanions } from '@/lib/directory';
import { inr } from '@/lib/format';
import { update, useDemo } from '@/lib/store';
import { useLoad } from '@/lib/use-load';

/** Guests sign in first and come back to the same activity. */
export function ExploreScreen() {
  const ask = useSearchParams();
  return (
    <Gate side="customer" next={ask.size ? `/explore?${ask}` : '/explore'}>
      <MyCity initialActivity={ask.get('activity') ?? ''} />
    </Gate>
  );
}

/** People only see companions from their own city, so an account without one picks it first. */
function MyCity({ initialActivity }: { initialActivity: string }) {
  const { city } = useDemo();
  if (city && city in CITIES) return <Directory key={city} city={city} initialActivity={initialActivity} />;
  return (
    <div className="wrap pt-6 pb-(--section-gap)">
      <h1 className="text-display-s">Which city are you in?</h1>
      <p className="mt-2 mb-6 text-ink-2">You’ll see companions from your city.</p>
      <CityChoice />
    </div>
  );
}

function Directory(p: { city: CityKey; initialActivity: string }) {
  const { data, failed, retry } = useLoad(p.city, getCompanions);
  if (failed) return <LoadFailed retry={retry} />;
  return data ? <Explore companions={data} {...p} /> : <Skeleton />;
}

function Explore({ companions, city, initialActivity }: { companions: Companion[]; city: CityKey; initialActivity: string }) {
  const { blocked, bookings, waitlist } = useDemo();
  const hidden = new Set(bookings.filter(b => blocked.includes(b.id)).map(b => b.companionId));
  const [activity, setActivity] = useState<ActivityKey | ''>(ACTIVITY_KEYS.includes(initialActivity as ActivityKey) ? (initialActivity as ActivityKey) : '');
  const [lang, setLang] = useState('');
  const [maxRate, setMaxRate] = useState(1000);
  const [minRating, setMinRating] = useState(0);
  const [gender, setGender] = useState('');
  const [sort, setSort] = useState<'rating' | 'outings' | 'price'>('rating');
  const sheet = useRef<HTMLDialogElement>(null);
  const citySheet = useRef<HTMLDialogElement>(null);

  const rateOf = (c: Companion) => (activity ? c.activities[activity] : Math.min(...Object.values(c.activities)));
  const results = companions
    .filter(c => !hidden.has(c.id))
    .filter(c => !activity || c.activities[activity] != null)
    .filter(c => !lang || c.languages.includes(lang))
    .filter(c => (rateOf(c) ?? 0) <= maxRate)
    .filter(c => (c.rating ?? 0) >= minRating)
    .filter(c => !gender || c.gender === gender)
    .sort((a, b) => (sort === 'rating' ? (b.rating ?? 0) - (a.rating ?? 0) : sort === 'outings' ? b.outings - a.outings : (rateOf(a) ?? 0) - (rateOf(b) ?? 0)));

  const status = CITIES[city].status;
  const onList = waitlist.includes(city);

  const active = [lang, maxRate < 1000, minRating, gender].filter(Boolean).length;
  const clear = () => { setLang(''); setMaxRate(1000); setMinRating(0); setGender(''); setActivity(''); };

  const filters = (
    <div className="space-y-5">
      <Field label="Language">
        <select className="field" value={lang} onChange={e => setLang(e.target.value)}>
          <option value="">Any language</option>
          {LANGUAGES.map(l => <option key={l}>{l}</option>)}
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
      <div className="mb-4">
        <div className="min-w-0">
          <h1 className="text-display-s">Companions in {CITIES[city].name}</h1>
          <p className="mt-2 text-ink-2" role="status">{results.length} {results.length === 1 ? 'person' : 'people'}{activity ? ` for ${ACTIVITIES[activity].label.toLowerCase()}` : ', each reviewed by our team'}</p>
          <button type="button" className="link mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold" onClick={() => citySheet.current?.showModal()}><Icon name="pin" className="size-4" />Change city</button>
        </div>
        {/* Activity first: it is the one choice that changes every price in the list */}
        <div role="group" aria-label="Activity" className="-mx-(--gutter) mt-2 flex gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]">
          {(['', ...ACTIVITY_KEYS] as const).map(k => (
            <button key={k || 'all'} type="button" aria-pressed={activity === k} onClick={() => setActivity(k)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-inset transition-colors duration-(--dur-short) ${activity === k ? 'bg-teal text-accent-ink ring-teal' : 'bg-surface text-ink ring-edge hover:bg-paper-2'}`}>
              {k && <Icon name={k} className="size-4" />}{k ? ACTIVITIES[k].short : 'All'}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            Sort
            <select className="field w-auto" value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
              <option value="rating">Rating</option><option value="outings">Completed outings</option><option value="price">Price</option>
            </select>
          </label>
          <button type="button" className="btn-ghost" onClick={() => sheet.current?.showModal()}><Icon name="filter" className="size-4" />Filters{active > 0 && <span className="pop grid size-5 place-items-center rounded-full bg-teal text-xs text-accent-ink">{active}</span>}</button>
        </div>
      </div>

      {status === 'pilot' && (
        <p className="mb-8 rounded-lg bg-marigold-50 p-4 text-marigold-ink">{CITIES[city].name} is an invite-only pilot. You can browse, and bookings need an invite from our team.</p>
      )}

      <div>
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
        ) : companions.length === 0 ? (
          <Empty icon="user" title={`Companions are joining in ${CITIES[city].name}`}>Every profile is reviewed by a person before it goes live. Check back soon, or <Link className="link" href="/companions/join">become a companion</Link>.</Empty>
        ) : results.length === 0 ? (
          <Empty icon="filter" title="Nobody matches these filters"><p>Try another activity, language or price.</p><button type="button" className="btn-primary mt-4" onClick={clear}>Clear filters</button></Empty>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule" aria-label="Companions">
            {results.map(c => <li key={c.id} className="enter"><CompanionCard c={c} focus={activity || undefined} /></li>)}
          </ul>
        )}
      </div>

      <dialog ref={citySheet} aria-labelledby="city-title" className="sheet" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="mb-4 flex items-center justify-between"><h2 id="city-title" className="text-title">Your city</h2><button type="button" className="link min-h-11 text-sm" onClick={() => citySheet.current?.close()}>Close</button></div>
        <CityChoice onSaved={() => citySheet.current?.close()} />
      </dialog>

      <dialog ref={sheet} aria-labelledby="filters-title" className="sheet" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="mb-4 flex items-center justify-between"><h2 id="filters-title" className="text-title">Filters</h2>{active > 0 && <button type="button" className="link min-h-11 text-sm" onClick={clear}>Clear all</button>}</div>
        {filters}
        <button type="button" className="btn-primary mt-6 min-h-12 w-full" onClick={() => sheet.current?.close()}>Show {results.length} {results.length === 1 ? 'person' : 'people'}</button>
      </dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}
