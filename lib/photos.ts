// Server-only: companion photos are whatever image files sit in public/images/companions/<id>/.
// Drop photos in that folder and they appear, newest first (by file date), up to 10.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const MAX_PHOTOS = 10;
export type Photo = { src: string; ago: string };

const DIR = join(process.cwd(), 'public', 'images', 'companions');
const IMAGE = /\.(webp|jpe?g|png|avif)$/i;

function ago(ms: number): string {
  const days = Math.floor((Date.now() - ms) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 30 ? `${days} days ago` : `${Math.floor(days / 30)} months ago`;
}

export function photosOf(id: string): Photo[] {
  try {
    return readdirSync(join(DIR, id))
      .filter(f => IMAGE.test(f))
      .map(f => ({ f, t: statSync(join(DIR, id, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)
      .slice(0, MAX_PHOTOS)
      .map(({ f, t }) => ({ src: `/images/companions/${id}/${f}`, ago: ago(t) }));
  } catch {
    return []; // no folder yet: cards fall back to the initials avatar
  }
}

/** Latest photo per companion, for cards. */
export function covers(ids: string[]): Record<string, string> {
  return Object.fromEntries(ids.flatMap(id => {
    const p = photosOf(id)[0];
    return p ? [[id, p.src]] : [];
  }));
}
