// The companion directory, read in the browser with the signed-in person's access (migration 0014 closes it to visitors).
// Only live (approved) companions come back: Row Level Security hides the rest.
import { COMPANIONS, type Companion } from './data';
import { supabase } from './supabase';
import { seed } from './use-load';

type Row = Record<string, unknown>;
// Never '*': full names and dates of birth are private (migration 0013).
export const COMPANION_COLS = 'id, first_name, gender, age_range, city, languages, activities, bio, bio_pending, rating, outings, response_mins, cancel_rate, police, tint, availability, online, min_outings, venue_ids, live, reviews, photo_url';

export const toCompanion = (r: Row): Companion => ({
  id: r.id as string, name: String(r.first_name ?? ''), gender: r.gender === 'Man' || r.gender === 'Woman' ? r.gender : undefined, ageRange: (r.age_range as string) ?? '',
  city: r.city as Companion['city'], languages: (r.languages as string[]) ?? [], activities: (r.activities as Companion['activities']) ?? {},
  bio: (r.bio as string) ?? '', rating: r.rating == null ? null : Number(r.rating), outings: (r.outings as number) ?? 0, responseMins: (r.response_mins as number) ?? 0,
  cancelRate: (r.cancel_rate as number) ?? 0, police: !!r.police, tint: (r.tint as string) ?? '#037D70',
  availability: (r.availability as Companion['availability']) ?? [], reviews: (r.reviews as Companion['reviews']) ?? [],
  photo: (r.photo_url as string) ?? undefined, paused: r.online === false, minOutings: (r.min_outings as number) ?? 0, venueIds: (r.venue_ids as string[]) ?? undefined,
});

const review = !!process.env.NEXT_PUBLIC_REVIEW_DEMO; // local design review shows the sample people

/** Asks again, up to twice, when Supabase is briefly unavailable (it reloads for a few seconds after a database change). */
async function read<T extends { error: unknown }>(ask: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  for (const wait of [300, 1200]) {
    const r = await ask(AbortSignal.timeout(5000));
    if (!r.error) return r;
    await new Promise(done => setTimeout(done, wait));
  }
  return ask(AbortSignal.timeout(5000));
}

/** Everyone taking bookings in a city. The database only sends companions from the customer's own city (migration 0016). A read that still fails throws, so nobody sees "no companions" because of a network blip. */
export async function getCompanions(city: string): Promise<Companion[]> {
  if (review) return COMPANIONS.filter(c => c.city === city);
  const { data, error } = await read(signal => supabase.from('companions').select(COMPANION_COLS).eq('city', city).eq('live', true).eq('online', true).order('rating', { ascending: false, nullsFirst: false }).abortSignal(signal));
  if (error) throw new Error(`Directory: ${error.message}`);
  // A companion needs at least one activity with a price to be bookable.
  const list = ((data ?? []) as Row[]).map(toCompanion).filter(c => Object.keys(c.activities).length > 0);
  for (const c of list) seed(c.id, c); // a profile opens at once with what the list knows, then adds its posts
  return list;
}

/** One live companion with their approved posts, or null when there is none. */
export async function getCompanion(id: string): Promise<Companion | null> {
  if (review) return COMPANIONS.find(c => c.id === id) ?? null;
  const [{ data, error }, { data: posts }] = await Promise.all([
    read(signal => supabase.from('companions').select(COMPANION_COLS).eq('id', id).eq('live', true).abortSignal(signal).maybeSingle()),
    supabase.from('media').select('url, caption, created_at').eq('owner_kind', 'companion').eq('owner_id', id).eq('kind', 'post').eq('status', 'approved').order('created_at', { ascending: false }),
  ]);
  if (error) throw new Error(`Directory: ${error.message}`);
  if (!data) return null;
  return { ...toCompanion(data), posts: ((posts ?? []) as Row[]).map(p => ({ url: p.url as string, caption: (p.caption as string) ?? null, at: Date.parse(String(p.created_at)) })) };
}
