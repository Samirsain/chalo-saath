'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar, Badge, Empty, StatusChip } from '@/components/ui';
import { ACTIVITIES, ME_CUSTOMER, STATUS_LABEL, companion, customer } from '@/lib/data';
import { inr, when } from '@/lib/format';
import { shrinkImage } from '@/lib/image';
import { supabase } from '@/lib/supabase';
import { price } from '@/lib/rules';
import { resetDemo, update, useDemo } from '@/lib/store';

const TABS = ['Outings', 'Photos', 'Payments', 'Settings'] as const;
const MAX_PHOTOS = 9;

async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (file) { const photo = await shrinkImage(file, 256); update(() => ({ photo })); }
}

async function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
  const files = [...(e.target.files ?? [])];
  e.target.value = '';
  const added = await Promise.all(files.map(f => shrinkImage(f, 480)));
  update(s => ({ photos: [...added, ...(s.photos ?? [])].slice(0, MAX_PHOTOS) }));
}

export default function Account() {
  const router = useRouter();
  const s = useDemo();
  const me = customer(ME_CUSTOMER);
  const [tab, setTab] = useState<(typeof TABS)[number]>('Outings');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.emergency?.name ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mine = s.bookings.filter(b => b.customerId === ME_CUSTOMER).sort((a, b) => b.startAt - a.startAt);
  const paid = mine.filter(b => !['requested'].includes(b.status));
  const blockedBookings = s.bookings.filter(b => s.blocked.includes(b.id));

  function download() {
    const blob = new Blob([JSON.stringify({ profile: { verified: s.verified, emergency: s.emergency }, bookings: s.bookings.filter(b => b.customerId === ME_CUSTOMER) }, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'chalo-saath-my-data.json' });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="pt-6">
      {/* Profile header: photo and three figures, then the name and badges */}
      <header className="px-(--gutter)">
        <div className="flex items-center gap-5">
          <Avatar name={me.name} tint="var(--color-teal)" size="size-20 text-3xl" src={s.photo} />
          <dl className="grid flex-1 grid-cols-3 text-center">
            {[
              ['Outings', String(mine.length)],
              ['Rating', me.rating == null ? 'New' : me.rating.toFixed(1)],
              ['Days here', String(me.joinedDaysAgo)],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="font-display text-xl font-bold text-ink tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <h1 className="mt-4 text-section">{me.name}</h1>
        <p className="mt-2 flex flex-wrap gap-1.5">
          {s.verified ? <><Badge icon="id">ID verified, 18+</Badge><Badge icon="check">Selfie matched</Badge></> : <Badge tone="marigold" icon="clock">Not verified yet</Badge>}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="btn-ghost min-h-10 cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus">
            <input type="file" accept="image/*" className="sr-only" onChange={pickPhoto} />
            {s.photo ? 'Change photo' : 'Add a photo'}
          </label>
          <Link href="/explore" className="btn-primary min-h-10">Book an outing</Link>
        </div>
        {s.photo && <button type="button" className="link mt-2 text-sm active:opacity-70" onClick={() => update(() => ({ photo: undefined }))}>Remove photo</button>}
      </header>

      {/* Tabs */}
      <div role="tablist" aria-label="Your account" className="mt-6 grid grid-cols-4 border-b border-rule">
        {TABS.map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px min-h-12 border-b-2 text-sm font-semibold transition-colors duration-(--dur-micro) ${tab === t ? 'border-teal text-teal-700' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Outings' && (
        <section role="tabpanel" aria-label="Outings" className="pt-0.5">
          {mine.length === 0 ? (
            <div className="p-(--gutter)"><Empty icon="calendar" art="/images/outings-empty.webp" title="No outings yet"><Link href="/explore" className="btn-primary mt-3">Find a companion</Link></Empty></div>
          ) : (
            <ul className="grid grid-cols-3 gap-0.5">
              {mine.map(b => {
                const a = ACTIVITIES[b.activity];
                const label = `${a.short} with ${companion(b.companionId)!.name}, ${when(b.startAt)}, ${STATUS_LABEL[b.status]}`;
                return (
                  <li key={b.id}>
                    <Link href={`/outings/${b.id}`} aria-label={label} className="relative block aspect-square overflow-hidden bg-cream">
                      {a.art ? <Image src={a.art} alt="" fill sizes="160px" className="object-cover" /> : null}
                      <span className="absolute top-1.5 right-1.5"><StatusChip status={b.status} /></span>
                      <span className="absolute inset-x-0 bottom-0 bg-ink/75 px-2 py-1 text-xs font-semibold text-accent-ink">{when(b.startAt).split(',')[0]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'Photos' && (
        <section role="tabpanel" aria-label="Photos" className="pt-0.5">
          <ul className="grid grid-cols-3 gap-0.5">
            {(s.photos?.length ?? 0) < MAX_PHOTOS && (
              <li>
                <label className="grid aspect-square cursor-pointer place-items-center bg-paper-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus">
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
                  <span className="flex flex-col items-center gap-1"><Icon name="plus" className="size-6" />Add photo</span>
                </label>
              </li>
            )}
            {(s.photos ?? []).map((src, i) => (
              <li key={src.slice(-24) + i} className="relative aspect-square overflow-hidden bg-cream">
                <Image src={src} alt={`Your photo ${i + 1}`} fill sizes="160px" className="object-cover" />
                <span className="absolute top-1.5 left-1.5"><Badge tone="marigold">In review</Badge></span>
                <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => update(st => ({ photos: (st.photos ?? []).filter((_, j) => j !== i) }))}
                  className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-ink/75 text-accent-ink active:opacity-70"><Icon name="close" className="size-4" /></button>
              </li>
            ))}
          </ul>
          <p className="px-(--gutter) pt-3 text-xs text-muted">Up to {MAX_PHOTOS} photos, fully clothed, in a normal setting. A person checks each one before anyone else sees it.</p>
        </section>
      )}

      {tab === 'Payments' && (
        <section role="tabpanel" aria-label="Payments" className="px-(--gutter) pt-2">
          <ul className="divide-y divide-rule text-sm">
            {paid.map(b => {
              const p = price(b.rate, b.hours);
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <span className="flex-1">{ACTIVITIES[b.activity].short} with {companion(b.companionId)!.name}, {when(b.startAt)}</span>
                  <span className="tabular-nums">{inr(p.total)}{b.refund ? <span className="text-success">, refunded {b.refund}%</span> : null}</span>
                  <span className="w-full text-muted">GST invoice (prototype)</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === 'Settings' && (
        <div role="tabpanel" aria-label="Settings" className="divide-y divide-rule px-(--gutter)">
          <Section title="Verification">
            <div className="flex items-center gap-4">
              <Image src={s.verified ? '/images/verify/verification-verified.webp' : '/images/verify/verification-pending.webp'} alt="" width={600} height={600} className="size-20 rounded-lg bg-cream-3 object-cover" />
              <p className="flex-1 text-sm text-muted">{s.verified ? 'Next selfie check in 90 days, or sooner on a new phone.' : <>Needed before your first booking. <Link className="link" href="/signin?next=/account">Verify now</Link></>}</p>
            </div>
          </Section>

          <Section title="Emergency contact">
            {editing ? (
              <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); update(st => ({ emergency: { name: name.trim() || 'Contact', phone: st.emergency?.phone ?? '+91 xxxxxxxxxx' } })); setEditing(false); }}>
                <label className="flex-1"><span className="label">Name</span><input className="field" value={name} onChange={e => setName(e.target.value)} /></label>
                <button className="btn-primary">Save</button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm">{s.emergency ? <><strong className="text-ink">{s.emergency.name}</strong>, {s.emergency.phone}</> : 'None added. SOS works best with one.'}</p>
                <button type="button" className="btn-ghost min-h-10" onClick={() => setEditing(true)}>{s.emergency ? 'Change' : 'Add'}</button>
              </div>
            )}
          </Section>

          <Section title="Blocked">
            {blockedBookings.length === 0 ? <p className="text-sm text-muted">You haven’t blocked anyone.</p> : (
              <ul className="space-y-2 text-sm">
                {blockedBookings.map(b => (
                  <li key={b.id} className="flex items-center justify-between">
                    <span>{companion(b.companionId)!.name}</span>
                    <button type="button" className="link active:opacity-70" onClick={() => update(st => ({ blocked: st.blocked.filter(x => x !== b.id) }))}>Unblock</button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Demo data">
            <p className="text-sm text-muted">Put the sample bookings, chats and photos back the way they started.</p>
            <button type="button" className="btn-ghost mt-3 min-h-10" onClick={() => { resetDemo(); router.push('/'); }}>Reset demo data</button>
          </Section>

          <Section title="Privacy and your data">
            <p className="text-sm text-muted">Chats and call details are kept for 180 days for safety reviews, then deleted. You can change optional choices or take a copy of your data at any time.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="btn-ghost min-h-10" onClick={download}>Download my data</button>
              <button type="button" className="btn-ghost min-h-10" onClick={async () => { await supabase.auth.signOut(); update(() => ({ signedIn: false, verified: false })); router.push('/'); }}>Sign out</button>
            </div>
            <div className="mt-5">
              {!confirmDelete ? (
                <button type="button" className="text-sm font-semibold text-error underline underline-offset-4 active:opacity-70" onClick={() => setConfirmDelete(true)}>Delete my account</button>
              ) : (
                <div className="rounded-lg bg-error-50 p-4 text-sm">
                  <p className="font-semibold text-error-700">Delete your account? Open bookings are cancelled with refunds by our policy. Safety records are kept for 180 days as the law requires, then deleted.</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" className="btn-sos min-h-10" onClick={() => { resetDemo(); update(() => ({ signedIn: false, verified: false })); router.push('/'); }}>Delete account</button>
                    <button type="button" className="btn-ghost min-h-10" onClick={() => setConfirmDelete(false)}>Keep it</button>
                  </div>
                </div>
              )}
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="py-5"><h2 className="mb-3 text-title">{title}</h2>{children}</section>;
}
