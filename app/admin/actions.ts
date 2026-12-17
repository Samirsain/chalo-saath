'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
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
