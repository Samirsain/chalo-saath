'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { CityChoice } from '@/components/city';
import { CompanionCard } from '@/components/companion-card';
import { LoadFailed } from '@/components/companion-loader';
import { hasDrawing } from '@/components/scene';
import { Gate, Skeleton } from '@/components/gate';
import { Icon } from '@/components/icons';
import { Empty } from '@/components/ui';
import { ACTIVITIES, ACTIVITY_KEYS, CITIES, LANGUAGES, type ActivityKey, type CityKey, type Companion } from '@/lib/data';
import { getCompanions } from '@/lib/directory';
import { inr } from '@/lib/format';
import { update, useDemo } from '@/lib/store';
import { useLoad } from '@/lib/use-load';
import { Stage } from './stage';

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
  return <Explore loaded={data} {...p} />;
}

/** The city shows at once; only the list waits for the people. */
function Explore({ loaded, city, initialActivity }: { loaded?: Companion[]; city: CityKey; initialActivity: string }) {
  const companions = loaded ?? [];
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

  const people = `${results.length} ${results.length === 1 ? 'person' : 'people'}`;

  const active = [lang, maxRate < 1000, minRating, gender].filter(Boolean).length;
  const clear = () => { setLang(''); setMaxRate(1000); setMinRating(0); setGender(''); setActivity(''); };

  const filters = (
    <div className="space-y-5">
      <Field label="Show first">
        <select className="field" value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
          <option value="rating">Best rated</option><option value="outings">Most outings</option><option value="price">Lowest price</option>
        </select>
      </Field>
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

  const filter = (
        <button type="button" aria-label={active ? `Sort and filter, ${active} on` : 'Sort and filter'} className="relative grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink transition-[scale] duration-(--dur-short) active:scale-[0.94]" onClick={() => sheet.current?.showModal()}>
          <Icon name="filter" />{active > 0 && <span aria-hidden="true" className="pop absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-deep text-xs font-semibold text-accent-ink">{active}</span>}
        </button>
  );

  return (
    <div>
      {/* Activity first: it is the one choice that changes every price in the list */}
      {hasDrawing(city) ? <Stage city={city} value={activity} onPick={setActivity} onCity={() => citySheet.current?.showModal()} filter={filter} /> : (
        <div className="px-(--gutter) pt-3">
          <h1 className="text-display-s">Companions in {CITIES[city].name}</h1>
          <button type="button" className="link mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold" onClick={() => citySheet.current?.showModal()}><Icon name="pin" className="size-4" />Change city</button>
        </div>
      )}
      <div className={`relative z-10 bg-paper px-(--gutter) pb-(--section-gap) ${hasDrawing(city) ? '-mt-6 rounded-t-[1.75rem] pt-5' : 'pt-3'}`}>
      {loaded && status !== 'waitlist' && <>
        <h2 key={activity} className="enter text-xl">{activity ? ACTIVITIES[activity].label : 'Everyone'}</h2>
        <p className="mt-1 mb-4 text-sm text-ink-2" role="status">{results.length ? `${people}, from ${inr(Math.min(...results.map(c => rateOf(c) ?? Infinity)))} an hour` : 'Nobody to show'}</p>
      </>}

      {status === 'pilot' && (
        <p className="mb-4 rounded-2xl bg-marigold-50 p-4 text-sm text-marigold-ink">{CITIES[city].name} is an invite-only pilot. You can browse, and bookings need an invite from our team.</p>
      )}

      <div>
        {!loaded ? <div className="-mx-(--gutter) -mt-5"><Skeleton /></div> : status === 'waitlist' ? (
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
          <ul key={activity} className="space-y-2.5" aria-label="Companions">
            {results.map((c, i) => <li key={c.id} className="enter" style={{ animationDelay: `${Math.min(i, 6) * 35}ms` }}><CompanionCard c={c} focus={activity || undefined} /></li>)}
          </ul>
        )}
      </div>
      </div>

      <dialog ref={citySheet} aria-labelledby="city-title" className="sheet" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="mb-4 flex items-center justify-between"><h2 id="city-title" className="text-title">Your city</h2><button type="button" className="link min-h-11 text-sm" onClick={() => citySheet.current?.close()}>Close</button></div>
        <CityChoice onSaved={() => citySheet.current?.close()} />
      </dialog>

      <dialog ref={sheet} aria-labelledby="filters-title" className="sheet" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="mb-4 flex items-center justify-between"><h2 id="filters-title" className="text-title">Sort and filter</h2>{active > 0 && <button type="button" className="link min-h-11 text-sm" onClick={clear}>Clear all</button>}</div>
        {filters}
        <button type="button" className="btn-primary mt-6 min-h-12 w-full" onClick={() => sheet.current?.close()}>Show {results.length} {results.length === 1 ? 'person' : 'people'}</button>
      </dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}
