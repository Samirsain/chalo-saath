'use client';
// Profile pictures and posts: shrunk on the phone, stored in Supabase Storage, and listed in the media table.
// Each one waits in review until a person approves it (admin console); only then can others see it.
import { setLocal, snapshot } from './store';
import { shrinkImage } from './image';
import { supabase } from './supabase';

export type Post = { id: string; url: string; kind: 'post' | 'avatar'; caption: string | null; status: 'in_review' | 'approved' | 'rejected'; at: number };
export const MAX_POSTS = 12;

export const toPost = (r: Record<string, unknown>): Post => ({
  id: r.id as string, url: r.url as string, kind: r.kind as Post['kind'], caption: (r.caption as string) ?? null,
  status: r.status as Post['status'], at: Date.parse(String(r.created_at)),
});

function owner(): ['customer' | 'companion', string] {
  const { me } = snapshot();
  return me.companion ? ['companion', me.companion] : ['customer', me.customer];
}

/** The signed-in person's own pictures and posts, in review or not, newest first. */
export async function loadMine() {
  const [kind, id] = owner();
  if (!id) return;
  const { data } = await supabase.from('media').select('*').eq('owner_kind', kind).eq('owner_id', id).order('created_at', { ascending: false });
  setLocal({ media: (data ?? []).map(toPost) });
}

/** Upload one picture. Returns an error message, or null when it is saved and waiting for review. */
export async function addPhoto(file: File, kind: Post['kind'], caption = ''): Promise<string | null> {
  if (!file.type.startsWith('image/')) return 'Choose a photo (JPEG, PNG or HEIC).';
  const { data: { user } } = await supabase.auth.getUser();
  const [ownerKind, ownerId] = owner();
  if (!user || !ownerId) return 'Sign in to add photos.';
  let blob: Blob;
  try { blob = await (await fetch(await shrinkImage(file, kind === 'avatar' ? 480 : 1080))).blob(); }
  catch { return 'That photo couldn’t be read. Try another one.'; }
  const path = `${user.id}/${crypto.randomUUID()}.jpg`; // storage policy: people write only inside their own folder
  const up = await supabase.storage.from('media').upload(path, blob, { contentType: 'image/jpeg' });
  if (up.error) return 'The upload didn’t finish. Check your connection and try again.';
  const url = supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
  const { data, error } = await supabase.from('media').insert({ owner_kind: ownerKind, owner_id: ownerId, url, kind, caption: caption.trim() || null }).select().single();
  if (error || !data) { await supabase.storage.from('media').remove([path]); return 'We couldn’t save that photo. Try again.'; }
  // A new profile picture replaces any earlier one still waiting.
  const stale = (snapshot().media ?? []).filter(p => kind === 'avatar' && p.kind === 'avatar' && p.status === 'in_review');
  for (const p of stale) await removePhoto(p);
  setLocal({ media: [toPost(data), ...(snapshot().media ?? [])] });
  return null;
}

export async function removePhoto(p: Post): Promise<string | null> {
  const { error } = await supabase.from('media').delete().eq('id', p.id);
  if (error) return 'We couldn’t remove that photo. Try again.';
  const path = p.url.split('/storage/v1/object/public/media/')[1];
  if (path) await supabase.storage.from('media').remove([path]);
  setLocal({ media: (snapshot().media ?? []).filter(x => x.id !== p.id), ...(p.kind === 'avatar' && snapshot().photo === p.url ? { photo: undefined } : {}) });
  return null;
}

/** Customers' short bio; companions edit theirs in the profile editor. */
export async function saveBio(bio: string): Promise<string | null> {
  const { me } = snapshot();
  const { error } = await supabase.from('customers').update({ bio: bio.trim() || null }).eq('id', me.customer);
  if (error) return 'We couldn’t save your bio. Try again.';
  setLocal({ bio: bio.trim() });
  return null;
}
