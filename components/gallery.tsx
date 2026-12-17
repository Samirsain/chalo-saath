'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { Photo } from '@/lib/photos';
import { useDemo } from '@/lib/store';
import { Icon } from './icons';

/** Swipeable profile gallery: native scroll-snap for touch, buttons and thumbnails for everyone else. Blurred for guests. */
export function Gallery({ photos, name }: { photos: Photo[]; name: string }) {
  const { signedIn } = useDemo();
  const track = useRef<HTMLUListElement>(null);
  const [i, setI] = useState(0);
  const go = (n: number) => {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(photos.length - 1, n));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
    setI(next);
  };

  return (
    <div className="space-y-2" aria-roledescription="carousel" aria-label={`${name}’s photos`}>
      <div className="relative overflow-hidden rounded-xl bg-paper-2">
        <ul ref={track} onScroll={e => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {photos.map((p, n) => (
            <li key={p.src} className="relative w-full shrink-0 snap-center" aria-roledescription="slide" aria-label={`Photo ${n + 1} of ${photos.length}`}>
              <Image src={p.src} alt={`${name}, photo ${n + 1}`} fill sizes="(min-width: 640px) 320px, 100vw" className={`object-cover object-top ${signedIn ? '' : 'scale-110 blur-xl'}`} preload={n === 0} />
            </li>
          ))}
        </ul>
        {!signedIn && (
          <div className="absolute inset-0 grid place-items-center bg-ink/20 p-4 text-center">
            <Link href="/signin" className="btn-ghost">Sign in to see photos</Link>
          </div>
        )}
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous photo" className="absolute top-1/2 left-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-ink shadow disabled:opacity-0"><Icon name="arrow" className="size-4 rotate-180" /></button>
            <button type="button" onClick={() => go(i + 1)} disabled={i === photos.length - 1} aria-label="Next photo" className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-ink shadow disabled:opacity-0"><Icon name="arrow" className="size-4" /></button>
            <span className="absolute top-2 right-2 rounded-full bg-ink/70 px-2 py-0.5 text-xs font-semibold text-accent-ink tabular-nums">{i + 1} / {photos.length}</span>
          </>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted"><Icon name="check" className="size-3.5 text-success" />Added {photos[i]?.ago}, matched to {name}’s verified selfie</p>
      {photos.length > 1 && (
        <ul className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Choose a photo">
          {photos.map((p, n) => (
            <li key={p.src} className="shrink-0">
              <button type="button" onClick={() => go(n)} aria-label={`Show photo ${n + 1}`} aria-current={n === i}
                className={`relative block size-12 overflow-hidden rounded-lg ring-2 ${n === i ? 'ring-teal' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                <Image src={p.src} alt="" fill sizes="48px" className={`object-cover object-top ${signedIn ? '' : 'blur-md'}`} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
