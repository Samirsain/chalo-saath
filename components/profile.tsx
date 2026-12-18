'use client';
// Social profile pieces shared by a customer's account and a companion's profile:
// the picture you can tap to change, the square posts grid, the full-screen post viewer and the new-post composer.
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { addPhoto, MAX_POSTS, removePhoto, type Post } from '@/lib/media';
import { checkMessage } from '@/lib/rules';
import type { Role } from '@/lib/supabase';
import { Icon } from './icons';
import { Avatar, Badge } from './ui';

type Shown = { url: string; caption: string | null; at: number; status?: Post['status']; id?: string };
const day = (t: number) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(t);
const STATUS: Record<Post['status'], { tone: 'marigold' | 'sos' | 'ok'; label: string; note: string }> = {
  in_review: { tone: 'marigold', label: 'In review', note: 'Only you can see this until a person approves it, usually within a few hours.' },
  rejected: { tone: 'sos', label: 'Not approved', note: 'This photo broke the photo rules, so nobody else can see it. Delete it and try another.' },
  approved: { tone: 'ok', label: 'Live', note: '' },
};

/** The top of every profile, yours or someone else's: face, three figures, name, then whatever that screen adds. */
export function ProfileHead({ face, figures, name, children }: { face: React.ReactNode; figures: [label: string, value: string][]; name: string; children?: React.ReactNode }) {
  return (
    <header className="px-(--gutter)">
      <div className="flex items-center gap-5">
        {face}
        <dl className="grid flex-1 grid-cols-3 text-center">
          {figures.map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="font-display text-xl font-bold text-ink tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <h1 className="mt-4 text-section">{name}</h1>
      {children}
    </header>
  );
}

/** The top of your own profile: everything in one compact row, with what you can change right under it. */
export function OwnHead({ face, figures, name, note, children }: { face: React.ReactNode; figures: [label: string, value: string][]; name: string; note: string; children?: React.ReactNode }) {
  return (
    <header className="px-(--gutter)">
      <div className="flex items-center gap-4">
        {face}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-section">{name}</h1>
          <p className="mt-0.5 truncate text-sm text-muted">{note}</p>
          <dl className="mt-1.5 flex gap-4 text-sm">
            {figures.map(([k, v]) => <div key={k} className="flex flex-row-reverse items-baseline gap-1"><dt className="text-muted">{k}</dt><dd className="font-semibold text-ink tabular-nums">{v}</dd></div>)}
          </dl>
        </div>
      </div>
      {children}
    </header>
  );
}

/** The profile picture. Your own opens the photo picker; a new picture shows to you at once and to others after review. */
export function ProfilePicture({ name, tint, src, pending, own, blurred, face: faceId }: { name: string; tint: string; src?: string; pending?: string; own?: Role; blurred?: boolean; face?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const face = <Avatar name={name} tint={tint} size={own ? "size-18 text-2xl" : "size-20 text-3xl"} src={pending ?? src} blurred={blurred} face={faceId} />;
  if (!own) return face;
  return (
    <div className="relative shrink-0">
      <label className="block cursor-pointer rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus">
        <input type="file" accept="image/*" className="sr-only" aria-label={src || pending ? 'Change profile picture' : 'Add a profile picture'} disabled={busy}
          onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setBusy(true); setErr((await addPhoto(own, f, 'avatar')) ?? ''); setBusy(false); }} />
        {face}
        <span className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full bg-teal text-accent-ink ring-2 ring-paper" aria-hidden="true">
          {busy ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <Icon name="plus" className="size-4" />}
        </span>
      </label>
      {pending && <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap"><Badge tone="marigold">In review</Badge></span>}
      {err && <p role="alert" className="absolute top-full mt-3 w-56 text-sm text-error">{err}</p>}
    </div>
  );
}

/** Square posts, newest first. Tapping one opens it full screen. Guests see them blurred. */
export function PostGrid({ posts, name, own, blurred, empty, lead }: { posts: Shown[]; name: string; own?: boolean; blurred?: boolean; empty: React.ReactNode; lead?: React.ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  if (posts.length === 0) return lead ? <div className="grid grid-cols-3 gap-0.5">{lead}<div className="col-span-2 grid content-center px-4">{empty}</div></div> : <>{empty}</>;
  return (
    <>
      <ul className="grid grid-cols-3 gap-0.5">
        {lead && <li>{lead}</li>}
        {posts.map((p, i) => (
          <li key={p.id ?? p.url}>
            <button type="button" onClick={() => !blurred && setOpen(i)} aria-label={`Open ${own ? 'your' : `${name}’s`} post from ${day(p.at)}${p.caption ? `: ${p.caption}` : ''}`}
              className="relative block aspect-square w-full group overflow-hidden bg-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
              <Image src={p.url} alt="" fill sizes="(min-width: 480px) 160px, 33vw" className={`object-cover transition-[filter] duration-(--dur-micro) group-active:brightness-90 ${blurred ? 'scale-110 blur-md' : ''} ${p.status && p.status !== 'approved' ? 'opacity-70' : ''}`} />
              {own && p.status && p.status !== 'approved' && <span className="absolute top-1.5 left-1.5"><Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge></span>}
            </button>
          </li>
        ))}
      </ul>
      {open != null && posts[open] && <PostViewer posts={posts} index={open} name={name} own={own} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

function PostViewer({ posts, index, name, own, onIndex, onClose }: { posts: Shown[]; index: number; name: string; own?: boolean; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  const p = posts[index];
  useEffect(() => { ref.current?.showModal(); }, []);
  const go = (d: number) => { setConfirm(false); setErr(''); onIndex((index + d + posts.length) % posts.length); };
  return (
    <dialog ref={ref} onClose={onClose} aria-label={`${name}, post ${index + 1} of ${posts.length}`}
      onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}
      className="pane m-auto h-dvh max-h-none w-full max-w-(--container) bg-ink p-0 text-accent-ink backdrop:bg-ink/80">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 px-(--gutter) py-3">
          <p className="text-sm text-accent-ink/80 tabular-nums">{index + 1} of {posts.length}</p>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="grid size-11 place-items-center rounded-full hover:bg-accent-ink/10"><Icon name="close" className="size-5" /></button>
        </div>
        <div className="relative min-h-0 flex-1">
          <Image key={p.url} src={p.url} alt={p.caption ?? `${name}, photo ${index + 1}`} fill sizes="480px" className="enter object-contain" preload />
          {posts.length > 1 && <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous post" className="absolute inset-y-0 left-0 w-1/4" />
            <button type="button" onClick={() => go(1)} aria-label="Next post" className="absolute inset-y-0 right-0 w-1/4" />
          </>}
        </div>
        <div className="space-y-2 px-(--gutter) pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {p.caption && <p className="text-pretty">{p.caption}</p>}
          <p className="text-sm text-accent-ink/70">{day(p.at)}</p>
          {own && p.status && p.status !== 'approved' && <p className="text-sm text-accent-ink/80">{STATUS[p.status].note}</p>}
          {own && p.id && (confirm ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Delete this post?</span>
              <button type="button" className="btn-sos min-h-10" onClick={async () => { const e = await removePhoto(p as Post); if (e) return setErr(e); ref.current?.close(); }}>Delete</button>
              <button type="button" className="btn-ghost min-h-10" onClick={() => setConfirm(false)}>Keep it</button>
            </div>
          ) : <button type="button" className="text-sm font-semibold text-accent-ink underline underline-offset-4" onClick={() => setConfirm(true)}>Delete post</button>)}
          {err && <p role="alert" className="text-sm text-error-50">{err}</p>}
        </div>
      </div>
    </dialog>
  );
}

/** The first square of your own grid. */
export const NEW_TILE = 'flex aspect-square w-full flex-col items-center justify-center gap-1.5 bg-teal-50 text-sm font-semibold text-teal-700 transition-colors duration-(--dur-micro) hover:bg-teal-100 active:bg-teal-100';

/** "New post": pick a photo, add a caption, share it for review. */
export function NewPost({ as, count, className = 'btn-ghost' }: { as: Role; count: number; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const full = count >= MAX_POSTS;
  const check = checkMessage(caption);

  function reset() { if (preview) URL.revokeObjectURL(preview); setFile(null); setPreview(''); setCaption(''); setErr(''); }

  return (
    <>
      <label className={`${className} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${full ? 'pointer-events-none opacity-55' : ''}`}>
        <input type="file" accept="image/*" className="sr-only" disabled={full} aria-describedby={full ? 'posts-full' : undefined}
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setFile(f); setPreview(URL.createObjectURL(f)); ref.current?.showModal(); }} />
        <Icon name="plus" className="size-5" />New post
      </label>
      {full && <span id="posts-full" className="sr-only">You have {MAX_POSTS} posts, the most allowed. Delete one to add another.</span>}
      <dialog ref={ref} onClose={reset} aria-labelledby="new-post-title" className="pane m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-surface p-0 text-ink shadow-[0_24px_64px_-24px_color-mix(in_oklab,var(--color-ink)_45%,transparent)] backdrop:bg-ink/60">
        <form method="dialog" className="space-y-4 p-5" onSubmit={async e => {
          e.preventDefault();
          if (!file || check.action === 'block') return;
          setBusy(true); const r = await addPhoto(as, file, 'post', caption); setBusy(false);
          if (r) return setErr(r);
          ref.current?.close();
        }}>
          <h2 id="new-post-title" className="text-title">New post</h2>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview URL, not an optimisable image */}
          {preview && <img src={preview} alt="The photo you picked" className="aspect-square w-full rounded-lg bg-cream object-cover" />}
          <label className="block"><span className="label">Caption (optional)</span>
            <textarea className="field min-h-20 py-2" maxLength={200} value={caption} onChange={e => { setCaption(e.target.value); setErr(''); }} aria-invalid={check.action === 'block'} aria-describedby="caption-note" />
          </label>
          <p id="caption-note" className={`text-sm ${check.action === 'block' ? 'text-error' : 'text-muted'}`}>{check.action === 'block' ? check.reason : 'No numbers, handles or links. A person checks every post before others see it.'}</p>
          {err && <p role="alert" className="text-sm text-error">{err}</p>}
          <div className="flex gap-2">
            <button className="btn-primary min-h-11 flex-1" disabled={busy || check.action === 'block'}>{busy ? 'Sharing…' : 'Share'}</button>
            <button type="button" className="btn-ghost min-h-11" onClick={() => ref.current?.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
