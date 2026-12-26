'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Gate } from '@/components/gate';
import { NEW_TILE, NewPost, PostGrid, ProfileHead, ProfilePicture } from '@/components/profile';
import { ThingTile } from '@/components/scene';
import { Settings } from '@/components/settings';
import { TabPanel, Tabs } from '@/components/tabs';
import { Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, STATUS_LABEL, companion, customer } from '@/lib/data';
import { when } from '@/lib/format';
import { saveBio } from '@/lib/media';
import { checkMessage, lapsed } from '@/lib/rules';
import { useDemo, useNow } from '@/lib/store';

const TABS = ['Posts', 'Outings', 'Settings'] as const;

export default function Page() {
  return <Gate side="customer" next="/account" instead="/partner/profile"><Account /></Gate>;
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
    <div>
      <ProfileHead name={me.name} city={s.city} note={`18+ confirmed, joined ${me.joinedDaysAgo === 0 ? 'today' : `${me.joinedDaysAgo} ${me.joinedDaysAgo === 1 ? 'day' : 'days'} ago`}`} face={<ProfilePicture name={me.name} tint="var(--color-teal)" src={s.photo} pending={pendingFace} own="customer" />}
        figures={[['Outings', String(mine.filter(b => b.status === 'completed' || b.status === 'paid_out').length)], ['Posts', String(posts.filter(p => p.status === 'approved').length)], ['Rating', me.rating ? me.rating.toFixed(1) : 'New']]}>
        {editing ? <BioForm onDone={() => setEditing(false)} /> : (
          <p className="mt-2 text-sm text-pretty text-ink-2">{s.bio || 'Tell companions a little about you.'} <button type="button" className="link -my-3 inline-flex min-h-11 items-center font-semibold" onClick={() => setEditing(true)}>{s.bio ? 'Edit' : 'Add bio'}</button></p>
        )}
      </ProfileHead>

      <div className="mt-4"><Tabs tabs={TABS} value={tab} onChange={setTab} label="Your account" /></div>
      <TabPanel key={tab} tab={tab} className={tab === 'Settings' ? '' : 'pt-4'}>
        {tab === 'Posts' && <PostGrid posts={posts} name={me.name} own lead={<NewPost as="customer" count={posts.length} className={NEW_TILE} />} empty={<p className="text-sm text-muted">Share a photo from an outing. Fully clothed, in a normal setting. A person checks each one first.</p>} />}

        {tab === 'Outings' && (mine.length === 0 ? (
          <div className="px-(--gutter)"><Empty icon="calendar" art="/images/outings-empty.webp" title="No outings yet"><Link href="/explore" className="btn-primary mt-3">Find a companion</Link></Empty></div>
        ) : (
          <ul className="grid grid-cols-3 gap-1.5 px-(--gutter)">
            {mine.map(b => {
              const a = ACTIVITIES[b.activity];
              return (
                <li key={b.id}>
                  <Link href={`/outings/${b.id}`} transitionTypes={['nav-forward']} aria-label={`${a.short} with ${companion(b.companionId)?.name ?? 'your companion'}, ${when(b.startAt)}, ${STATUS_LABEL[b.status]}`} className="card block overflow-hidden transition-[scale] duration-(--dur-short) ease-out active:scale-[0.96]">
                    <ThingTile k={b.activity} className="aspect-square w-full" />
                    <span className="block px-2 pt-2 pb-2.5 text-center text-xs font-semibold text-ink">{when(b.startAt).split(',')[0]}<span className="mt-1 block"><StatusChip status={b.status} lapsed={lapsed(b, now)} /></span></span>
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
    <form className="enter card mt-4 space-y-2 p-4 text-left" onSubmit={async e => {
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
