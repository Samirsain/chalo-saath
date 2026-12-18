'use client';
import Link from 'next/link';
import { useState } from 'react';
import { NewPost, PostGrid, ProfileHead, ProfilePicture } from '@/components/profile';
import { Settings } from '@/components/settings';
import { TabPanel, Tabs } from '@/components/tabs';
import { Badge } from '@/components/ui';
import { CITIES, companion } from '@/lib/data';
import { useDemo } from '@/lib/store';
import { ProfileEditor } from './editor';

const TABS = ['Posts', 'Edit', 'Settings'] as const;

/** A companion's own profile: what customers see at the top, then their photos, the details they can change, and settings. */
export function PartnerProfile({ initial }: { initial: (typeof TABS)[number] }) {
  const { media = [], me: ids, live, companionLive, bookings, profile } = useDemo();
  const [tab, setTab] = useState(initial);
  const me = companion(ids.companion)!;
  const posts = media.filter(p => p.owner === 'companion' && p.kind === 'post');
  const pendingFace = media.find(p => p.owner === 'companion' && p.kind === 'avatar' && p.status === 'in_review')?.url;
  const done = bookings.filter(b => b.companionId === ids.companion && (b.status === 'completed' || b.status === 'paid_out')).length;
  const approved = companionLive || !live;

  return (
    <div className="pt-6">
      <ProfileHead name={me.name} face={<ProfilePicture name={me.name} tint={me.tint} src={me.photo} pending={pendingFace} own="companion" />}
        figures={[['Posts', String(posts.filter(p => p.status === 'approved').length)], ['Outings', String(Math.max(me.outings, done))], ['Rating', me.rating ? me.rating.toFixed(1) : 'New']]}>
        <p className="mt-1 text-sm text-muted">{[me.ageRange && `Age ${me.ageRange}`, CITIES[me.city]?.name, profile.languages.join(', ')].filter(Boolean).join(', ')}</p>
        <p className="mt-1 text-pretty text-ink-2">{profile.bio || 'Add a bio so customers know what an outing with you is like.'}</p>
        <p className="mt-2">{approved ? <Badge icon="check">{profile.online ? 'Live in Explore' : 'Paused, hidden from Explore'}</Badge> : <Badge tone="marigold" icon="clock">Hidden until approved</Badge>}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {approved ? <Link href={`/c/${me.id}`} transitionTypes={['nav-forward']} className="btn-ghost">Preview</Link> : <button type="button" className="btn-ghost" onClick={() => setTab('Edit')}>Edit details</button>}
          <NewPost as="companion" count={posts.length} className="btn-primary" />
        </div>
      </ProfileHead>
      <div className="mt-5"><Tabs tabs={TABS} value={tab} onChange={setTab} label="Your profile" /></div>
      <TabPanel key={tab} tab={tab} className={tab === 'Posts' ? 'pt-0.5' : ''}>
        {tab === 'Posts' && <PostGrid posts={posts} name={me.name} own empty={
          <div className="px-(--gutter) py-10 text-center">
            <p className="font-semibold text-ink">No posts yet</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Add at least 3 photos of you out and about: fully clothed, in normal settings. A person checks each one first.</p>
          </div>
        } />}
        {tab === 'Edit' && <ProfileEditor />}
        {tab === 'Settings' && <Settings side="companion" />}
      </TabPanel>
    </div>
  );
}
