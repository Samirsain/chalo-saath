'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar, Badge, RuleNote, VerifiedBadges } from '@/components/ui';
import { ACTIVITIES, CITIES, type ActivityKey, type Companion } from '@/lib/data';
import { inr } from '@/lib/format';
import type { Photo } from '@/lib/photos';
import { fmtHour } from '@/lib/rules';
import { useDemo } from '@/lib/store';
import { AskQuestion } from './parts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TABS = ['Posts', 'About', 'Reviews'] as const;

/** A companion's profile, app style: photo and figures, then their posts, details and reviews. Photos blur for guests. */
export function ProfileView({ c, photos }: { c: Companion; photos: Photo[] }) {
  const { signedIn, posts } = useDemo();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Posts');
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  const all = [...(posts?.[c.id] ?? []), ...photos.map(p => p.src)];

  return (
    <div className="pt-6">
      <header className="px-(--gutter)">
        <div className="flex items-center gap-5">
          <Avatar name={c.name} tint={c.tint} size="size-20 text-3xl" blurred={!signedIn} src={all[0]} />
          <dl className="grid flex-1 grid-cols-3 text-center">
            {[['Rating', c.rating.toFixed(1)], ['Outings', String(c.outings)], ['Replies in', `${c.responseMins} min`]].map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-display text-xl font-bold text-ink tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <h1 className="mt-4 text-section">{c.name}</h1>
        <p className="mt-1 text-sm text-ink-2">Age {c.ageRange}, {CITIES[c.city].name}<br />{c.languages.join(', ')}</p>
        <div className="mt-3"><VerifiedBadges police={c.police} /></div>
      </header>

      <div role="tablist" aria-label={`${c.name}’s profile`} className="mt-5 grid grid-cols-3 border-b border-rule">
        {TABS.map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px min-h-12 border-b-2 text-sm font-semibold transition-colors duration-(--dur-micro) ${tab === t ? 'border-teal text-teal-700' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}{t === 'Posts' && all.length > 0 ? ` ${all.length}` : ''}
          </button>
        ))}
      </div>

      {tab === 'Posts' && (
        <section role="tabpanel" aria-label="Posts" className="relative pt-0.5">
          {all.length === 0 ? (
            <p className="px-(--gutter) py-10 text-center text-sm text-muted">No photos yet. New photos show here after a person checks them.</p>
          ) : (
            <>
              <ul className="grid grid-cols-3 gap-0.5">
                {all.map((src, i) => (
                  <li key={src.slice(-24) + i} className="relative aspect-square overflow-hidden bg-cream">
                    <Image src={src} alt={`${c.name}, photo ${i + 1}`} fill sizes="160px" className={`object-cover object-top ${signedIn ? '' : 'scale-110 blur-md'}`} />
                  </li>
                ))}
              </ul>
              {!signedIn && (
                <div className="absolute inset-0 grid place-items-center bg-ink/20 p-4">
                  <Link href={`/signin?next=/c/${c.id}`} className="btn-ghost">Sign in to see photos</Link>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {tab === 'About' && (
        <div role="tabpanel" aria-label="About" className="divide-y divide-rule px-(--gutter)">
          <p className="py-5 text-ink-2">{c.bio}</p>
          <section className="py-5" aria-labelledby="prices">
            <h2 id="prices" className="text-title">Activities and prices</h2>
            <ul className="mt-2 divide-y divide-rule">
              {acts.map(([k, rate]) => (
                <li key={k} className="flex items-center gap-3 py-3">
                  <Icon name={k} className="size-5 shrink-0 text-teal" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{ACTIVITIES[k].label}</p>
                    <p className="text-sm text-muted">1 to {k === 'event' ? 8 : 4} hours, 2 hours is {inr(rate * 2)}</p>
                  </div>
                  <p className="font-semibold text-ink tabular-nums">{inr(rate)}<span className="text-sm font-normal text-muted">/hr</span></p>
                </li>
              ))}
            </ul>
          </section>
          <section className="py-5" aria-labelledby="hours">
            <h2 id="hours" className="text-title">Usual weekly hours</h2>
            <ul className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
              {DAYS.map((d, i) => {
                const h = c.availability[i];
                return (
                  <li key={d} className={`rounded-lg px-0.5 py-2 ${h ? 'bg-teal-50 text-ink' : 'bg-paper-2 text-muted'}`}>
                    <span className="block font-semibold">{d}</span>
                    <span className="mt-1 block leading-tight">{h ? <>{fmtHour(h[0])}<br />{fmtHour(h[1])}</> : 'Off'}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-sm text-muted">Cancellation rate {c.cancelRate}%</p>
          </section>
        </div>
      )}

      {tab === 'Reviews' && (
        <section role="tabpanel" aria-label="Reviews" className="px-(--gutter)">
          <p className="pt-4 text-xs text-muted">Sample reviews, shown until real outings are rated.</p>
          {c.reviews.length === 0 ? <p className="py-6 text-ink-2">No reviews yet. {c.name} is new to Chalo Saath.</p> : (
            <ul className="divide-y divide-rule">
              {c.reviews.map(r => (
                <li key={r.by + r.when} className="py-4">
                  <div className="flex items-center justify-between gap-2"><p className="font-semibold text-ink">{r.by}</p><p className="text-sm text-muted">{r.when}</p></div>
                  <p className="mt-1 flex gap-0.5" role="img" aria-label={`${r.stars} stars`}>
                    {[0, 1, 2, 3, 4].map(n => <Icon key={n} name="star" className={`size-4 ${n < r.stars ? 'fill-marigold text-marigold-ink' : 'text-edge'}`} />)}
                  </p>
                  <p className="mt-2 text-ink-2">{r.text}</p>
                  <p className="mt-2 flex flex-wrap gap-1.5">{r.tags.map(t => <Badge key={t} tone="teal">{t}</Badge>)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="space-y-4 border-t border-rule px-(--gutter) pt-5">
        <AskQuestion id={c.id} name={c.name} />
        <RuleNote />
      </div>
    </div>
  );
}
