// The public companion directory, read on the server for Home, Explore, profiles and booking.
// Only live (approved) companions come back: Row Level Security hides the rest from the anon key.
import { COMPANIONS, type Companion } from './data';
import { supabase } from './supabase';

type Row = Record<string, unknown>;
export const toCompanion = (r: Row): Companion => ({
  id: r.id as string, name: String(r.name).split(' ')[0], gender: r.gender === 'Man' ? 'Man' : 'Woman', ageRange: (r.age_range as string) ?? '',
  city: r.city as Companion['city'], languages: (r.languages as string[]) ?? [], activities: (r.activities as Companion['activities']) ?? {},
  bio: (r.bio as string) ?? '', rating: Number(r.rating ?? 0), outings: (r.outings as number) ?? 0, responseMins: (r.response_mins as number) ?? 0,
  cancelRate: (r.cancel_rate as number) ?? 0, police: !!r.police, tint: (r.tint as string) ?? '#037D70',
  availability: (r.availability as Companion['availability']) ?? [], reviews: (r.reviews as Companion['reviews']) ?? [],
  photo: (r.photo_url as string) ?? undefined,
});

const review = !!process.env.NEXT_PUBLIC_REVIEW_DEMO; // local design review shows the sample people

export async function getCompanions(): Promise<Companion[]> {
  if (review) return COMPANIONS;
  const { data } = await supabase.from('companions').select('*').eq('live', true).order('rating', { ascending: false });
  // A companion needs at least one activity with a price to be bookable.
  return ((data ?? []) as Row[]).map(toCompanion).filter(c => Object.keys(c.activities).length > 0);
}

export async function getCompanion(id: string): Promise<Companion | undefined> {
  if (review) return COMPANIONS.find(c => c.id === id);
  const [{ data }, { data: posts }] = await Promise.all([
    supabase.from('companions').select('*').eq('id', id).eq('live', true).maybeSingle(),
    supabase.from('media').select('url, caption, created_at').eq('owner_kind', 'companion').eq('owner_id', id).eq('kind', 'post').eq('status', 'approved').order('created_at', { ascending: false }),
  ]);
  if (!data) return undefined;
  return { ...toCompanion(data), posts: ((posts ?? []) as Row[]).map(p => ({ url: p.url as string, caption: (p.caption as string) ?? null, at: Date.parse(String(p.created_at)) })) };
}
