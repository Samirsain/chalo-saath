'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Gate } from '@/components/gate';
import { NewPost, PostGrid, ProfileHead, ProfilePicture } from '@/components/profile';
import { Settings } from '@/components/settings';
import { TabPanel, Tabs } from '@/components/tabs';
import { Badge, Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, STATUS_LABEL, companion, customer } from '@/lib/data';
import { when } from '@/lib/format';
import { saveBio } from '@/lib/media';
import { checkMessage, lapsed } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';

const TABS = ['Posts', 'Outings', 'Settings'] as const;

export default function Page() {
  return <Gate side="customer" title="Your account" next="/account" instead="/partner/profile"><Account /></Gate>;
}

function Account() {
  const s = useDemo();
  const now = useNow();
  const me = customer(s.me.customer);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Posts');
  const [editing, setEditing] = useState(false);
  const media = (s.media ?? []).filter(p => p.owner === 'customer');
  const posts = media.filter(p => p.kind === 'post');
  const pendingFace = media.find(p => p.kind === 'avatar' && p.status === 'in_review')?.url;
  const mine = s.bookings.filter(b => b.customerId === s.me.customer).sort((a, b) => b.startAt - a.startAt);

  return (
    <div className="pt-6">
      <ProfileHead name={me.name} face={<ProfilePicture name={me.name} tint="var(--color-teal)" src={s.photo} pending={pendingFace} own="customer" />}
        figures={[['Posts', String(posts.filter(p => p.status === 'approved').length)], ['Outings', String(mine.filter(b => b.status === 'completed' || b.status === 'paid_out').length)], ['Rating', me.rating ? me.rating.toFixed(1) : 'New']]}>
        {editing ? <BioForm onDone={() => setEditing(false)} /> : <p className="mt-1 text-pretty text-ink-2">{s.bio || 'Add a short bio so companions know a little about you.'}</p>}
        <p className="mt-2 flex flex-wrap gap-1.5">
          <Badge icon="check">18+ confirmed</Badge>
          {me.joinedDaysAgo > 0 && <Badge tone="muted">Joined {me.joinedDaysAgo} {me.joinedDaysAgo === 1 ? 'day' : 'days'} ago</Badge>}
        </p>
        {!editing && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="btn-ghost" onClick={() => setEditing(true)}>{s.bio ? 'Edit bio' : 'Add bio'}</button>
            <NewPost as="customer" count={posts.length} />
          </div>
        )}
      </ProfileHead>

      <div className="mt-6"><Tabs tabs={TABS} value={tab} onChange={setTab} label="Your account" /></div>
      <TabPanel key={tab} tab={tab} className={tab === 'Settings' ? '' : 'pt-0.5'}>
        {tab === 'Posts' && <PostGrid posts={posts} name={me.name} own empty={
          <div className="px-(--gutter) py-10 text-center">
            <p className="font-semibold text-ink">No posts yet</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Share a photo from an outing. Fully clothed, in a normal setting. A person checks each one first.</p>
          </div>
        } />}

        {tab === 'Outings' && (mine.length === 0 ? (
          <div className="p-(--gutter)"><Empty icon="calendar" art="/images/outings-empty.webp" title="No outings yet"><Link href="/explore" className="btn-primary mt-3">Find a companion</Link></Empty></div>
        ) : (
          <ul className="grid grid-cols-3 gap-0.5">
            {mine.map(b => {
              const a = ACTIVITIES[b.activity];
              return (
                <li key={b.id}>
                  <Link href={`/outings/${b.id}`} transitionTypes={['nav-forward']} aria-label={`${a.short} with ${companion(b.companionId)?.name ?? 'your companion'}, ${when(b.startAt)}, ${STATUS_LABEL[b.status]}`} className="relative block aspect-square overflow-hidden bg-cream focus-visible:-outline-offset-2">
                    {a.art ? <Image src={a.art} alt="" fill sizes="160px" className="object-cover" /> : null}
                    <span className="absolute top-1.5 right-1.5"><StatusChip status={b.status} lapsed={lapsed(b, now)} /></span>
                    <span className="absolute inset-x-0 bottom-0 bg-ink/75 px-2 py-1 text-xs font-semibold text-accent-ink">{when(b.startAt).split(',')[0]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}

        {tab === 'Settings' && <Settings side="customer" />}
      </TabPanel>
    </div>
  );
}

function BioForm({ onDone }: { onDone: () => void }) {
  const [bio, setBio] = useState(useDemo().bio ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const check = checkMessage(bio);
  const bad = check.action === 'block';
  return (
    <form className="enter mt-2 space-y-2" onSubmit={async e => {
      e.preventDefault();
      if (bad) return;
      setBusy(true);
      const failed = await saveBio(bio);
      setBusy(false);
      if (failed) setErr(failed); else onDone();
    }}>
      <label className="block"><span className="label">Bio</span>
        <textarea className="field min-h-20 py-2" maxLength={160} value={bio} autoFocus onChange={e => { setBio(e.target.value); setErr(''); }} aria-invalid={bad} aria-describedby="bio-note" />
      </label>
      <p id="bio-note" className={`text-sm ${bad ? 'text-error' : 'text-muted'}`}>{bad ? check.reason : `${160 - bio.length} characters left. No numbers, handles or links.`}</p>
      {err && <p role="alert" className="text-sm text-error">{err}</p>}
      <div className="flex gap-2"><button className="btn-primary" disabled={bad || busy}>{busy ? 'Saving…' : 'Save bio'}</button><button type="button" className="btn-ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
