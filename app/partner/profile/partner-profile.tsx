'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { NEW_TILE, NewPost, PostGrid, ProfileHead, ProfilePicture } from '@/components/profile';
import { Settings } from '@/components/settings';
import { TabPanel, Tabs } from '@/components/tabs';
import { Badge } from '@/components/ui';
import { CITIES, companion } from '@/lib/data';
import { useDemo } from '@/lib/store';
import { Progress, useSteps, type Section } from '../steps';
import { ProfileEditor } from './editor';

const TABS = ['Posts', 'Details', 'Settings'] as const;
const SECTIONS: (Section | '')[] = ['bio', 'languages', 'rates', 'hours', 'accept'];

/** A companion's own profile: what customers see at the top, then their photos, the details they can change, and settings. */
export function PartnerProfile() {
  const ask = useSearchParams(); // ?tab=Details&open=bio, from the dashboard's steps
  const { media = [], me: ids, bookings, profile } = useDemo();
  const { steps, left, next, approved } = useSteps();
  const [tab, setTab] = useState(TABS.find(t => t === ask.get('tab')) ?? 'Posts');
  const [open, setOpen] = useState(SECTIONS.find(s => s === ask.get('open')) ?? '');
  const me = companion(ids.companion)!;
  const posts = media.filter(p => p.owner === 'companion' && p.kind === 'post');
  const pendingFace = media.find(p => p.owner === 'companion' && p.kind === 'avatar' && p.status === 'in_review')?.url;
  const done = bookings.filter(b => b.companionId === ids.companion && (b.status === 'completed' || b.status === 'paid_out')).length;

  return (
    <div>
      <ProfileHead name={me.name} city={me.city} note={[me.ageRange && `Age ${me.ageRange}`, CITIES[me.city]?.name].filter(Boolean).join(', ')} face={<ProfilePicture name={me.name} tint={me.tint} src={me.photo} pending={pendingFace} own="companion" />}
        figures={[['Outings', String(Math.max(me.outings, done))], ['Posts', String(posts.filter(p => p.status === 'approved').length)], ['Rating', me.rating ? me.rating.toFixed(1) : 'New']]}>
        <p className="mt-3 line-clamp-2 text-sm text-ink-2">{profile.bio || 'Add a bio so customers know what an outing with you is like.'}</p>
        {!approved && (
          <div className="mt-4 rounded-card bg-teal-50 p-3.5 text-left">
            <p key={left} className="enter flex items-center gap-2 font-semibold text-ink">{left === 0 && <Icon name="check" className="pop size-5 text-success" />}{left ? `${steps.length - left} of ${steps.length} steps done` : 'Our team is reviewing your profile'}</p>
            <div className="my-2.5"><Progress done={steps.length - left} of={steps.length} /></div>
            {next
              ? <button type="button" className="link min-h-11 text-left text-sm font-semibold" onClick={() => { setTab(next.tab); if (next.open) setOpen(next.open); }}>Next: {next.label.toLowerCase()}</button>
              : <p className="text-sm text-ink-2">We usually reply within 48 hours. You can keep editing meanwhile.</p>}
          </div>
        )}
        <div className="mt-1 flex min-h-11 items-center justify-between gap-3">{approved ? <Badge icon="check">{profile.online ? 'Live in Explore' : 'Paused, hidden from Explore'}</Badge> : <Badge tone="marigold" icon="clock">Hidden until approved</Badge>}
          {approved && <Link href={`/c/${me.id}`} transitionTypes={['nav-forward']} className="link inline-flex min-h-11 items-center text-sm font-semibold">See as a customer</Link>}
        </div>
      </ProfileHead>
      <div className="mt-4"><Tabs tabs={TABS} value={tab} onChange={setTab} label="Your profile" /></div>
      <TabPanel key={tab} tab={tab} className={tab === 'Posts' ? 'pt-4' : ''}>
        {tab === 'Posts' && <PostGrid posts={posts} name={me.name} own lead={<NewPost as="companion" count={posts.length} className={NEW_TILE} />} empty={<p className="text-sm text-muted">Add at least 3 photos of you out and about: fully clothed, in normal settings. A person checks each one first.</p>} />}
        {tab === 'Details' && <ProfileEditor open={open} onOpen={setOpen} />}
        {tab === 'Settings' && <Settings side="companion" />}
      </TabPanel>
    </div>
  );
}
