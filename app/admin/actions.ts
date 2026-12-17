'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminDb } from '@/lib/admin-db';
import { ADMIN_COOKIE, adminToken, tokenFor } from '@/lib/admin-auth';

export async function adminLogin(form: FormData) {
  const token = await adminToken();
  const tried = await tokenFor(String(form.get('password') ?? ''));
  if (!token || tried !== token) {
    await new Promise(r => setTimeout(r, 800)); // slows down guessing
    redirect(token ? '/admin/login?e=wrong' : '/admin/login?e=unset');
  }
  (await cookies()).set(ADMIN_COOKIE, token, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 60 * 60 * 8 });
  redirect('/admin');
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect('/admin/login');
}

/** Every admin action checks the cookie itself, not only the proxy in front of /admin. */
async function db() {
  const token = await adminToken();
  if (!token || (await cookies()).get(ADMIN_COOKIE)?.value !== token) redirect('/admin/login');
  const client = adminDb();
  if (!client) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return client;
}
const id = (f: FormData) => String(f.get('id') ?? '');
const done = () => { revalidatePath('/admin'); revalidatePath('/explore'); revalidatePath('/'); };

export async function setCompanionLive(form: FormData) {
  await (await db()).from('companions').update({ live: form.get('live') === 'true' }).eq('id', id(form));
  done();
}

export async function decideReport(form: FormData) {
  const d = await db();
  const outcome = String(form.get('outcome'));
  await d.from('reports').update({ status: outcome === 'dismiss' ? 'dismissed' : 'actioned', action: outcome }).eq('id', id(form));
  // Hiding the reported companion takes them out of Explore at once.
  if (outcome === 'hide') await d.from('companions').update({ live: false }).eq('id', String(form.get('against')));
  done();
}

export async function resolveSos(form: FormData) {
  const d = await db();
  const { data } = await d.from('sos_events').select('timeline').eq('id', id(form)).maybeSingle();
  const at = new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date());
  await d.from('sos_events').update({ resolved_at: new Date().toISOString(), timeline: [...((data?.timeline as string[]) ?? []), `${at} Safety team confirmed the user is safe`] }).eq('id', id(form));
  done();
}

export async function reviewPhoto(form: FormData) {
  const status = form.get('status') === 'approved' ? 'approved' : 'rejected';
  await (await db()).from('media').update({ status }).eq('id', id(form)); // approving a profile picture sets it (trigger media_avatar)
  done();
}
