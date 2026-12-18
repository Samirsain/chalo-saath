'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { PostGrid, ProfileHead, ProfilePicture } from '@/components/profile';
import { TabPanel, Tabs } from '@/components/tabs';
import { Badge, RuleNote, VerifiedBadges } from '@/components/ui';
import { ACTIVITIES, CITIES, type ActivityKey, type Companion } from '@/lib/data';
import { inr } from '@/lib/format';
import type { Photo } from '@/lib/photos';
import { fmtHour } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';
import { AskQuestion } from './parts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TABS = ['About', 'Posts', 'Reviews'] as const;

/** A companion's profile, app style: photo, figures and bio, then prices and hours, posts and reviews. Photos blur for guests. */
export function ProfileView({ c, photos }: { c: Companion; photos: Photo[] }) {
  const { signedIn, me } = useDemo();
  const mine = me.companion === c.id;
  const now = useNow();
  const [tab, setTab] = useState<(typeof TABS)[number]>('About');
  const acts = Object.entries(c.activities) as [ActivityKey, number][];
  // Approved posts from the database; the local design review shows the sample photos instead.
  const all = c.posts ?? photos.map((p, i) => ({ url: p.src, caption: null, at: now - i * 864e5 }));

  return (
    <div className="pt-2">
      <div className="px-(--gutter)">
        <Link href={mine ? '/partner/profile' : '/explore'} transitionTypes={['nav-back']} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal"><Icon name="arrow" className="size-4 rotate-180" />{mine ? 'Your profile' : 'Explore'}</Link>
      </div>
      {mine && <p className="mx-(--gutter) mb-4 rounded-lg bg-teal-50 px-3 py-2.5 text-sm text-ink">This is how customers see you.</p>}
      <ProfileHead name={c.name} face={<ProfilePicture name={c.name} tint={c.tint} src={c.photo ?? all[0]?.url} blurred={!signedIn} face={c.id} />}
        figures={[['Rating', c.rating ? c.rating.toFixed(1) : 'New'], ['Outings', String(c.outings)], ['From', `${inr(Math.min(...acts.map(([, r]) => r)))}/hr`]]}>
        <p className="mt-1 text-sm text-muted">{[c.ageRange && `Age ${c.ageRange}`, CITIES[c.city].name, c.languages.join(', ')].filter(Boolean).join(', ')}</p>
        {c.bio && <p className="mt-2 text-pretty text-ink-2">{c.bio}</p>}
        <div className="mt-3"><VerifiedBadges police={c.police} /></div>
      </ProfileHead>

      <div className="mt-5"><Tabs tabs={TABS} value={tab} onChange={setTab} label={`${c.name}’s profile`} count={{ Posts: all.length, Reviews: c.reviews.length }} /></div>

      <TabPanel key={tab} tab={tab}>
      {tab === 'Posts' && (
        <section className="relative pt-0.5">
          <PostGrid posts={all} name={c.name} blurred={!signedIn} empty={<p className="px-(--gutter) py-10 text-center text-sm text-muted">{c.name} hasn’t shared any photos yet.</p>} />
          {!signedIn && all.length > 0 && (
            <div className="absolute inset-0 grid place-items-center bg-ink/20 p-4">
              <Link href={`/signin?next=/c/${c.id}`} className="btn-ghost">Sign in to see photos</Link>
            </div>
          )}
        </section>
      )}

      {tab === 'About' && (
        <div className="divide-y divide-rule px-(--gutter)">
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
            {c.cancelRate > 0 && <p className="mt-3 text-sm text-muted">Cancels {c.cancelRate}% of accepted outings</p>}
          </section>
        </div>
      )}

      {tab === 'Reviews' && (
        <section className="px-(--gutter)">
          {c.reviews.length === 0 ? <p className="py-6 text-ink-2">No reviews yet.</p> : (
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
      </TabPanel>

      <div className="space-y-4 border-t border-rule px-(--gutter) pt-5">
        {!mine && <AskQuestion id={c.id} name={c.name} />}
        <RuleNote />
      </div>
    </div>
  );
}
