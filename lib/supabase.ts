// The one Supabase client for the browser. Only the public URL and anon key: Row Level Security protects the data.
import { createClient } from '@supabase/supabase-js';

/** How this page was opened, read before the client clears the address: from an email or Google link, and whether that link had failed. */
export const landing = (() => {
  if (typeof window === 'undefined') return { fromLink: false, error: '' };
  const p = new URLSearchParams(location.hash.slice(1) || location.search);
  const code = p.get('error_code') ?? p.get('error') ?? '';
  return {
    fromLink: p.has('access_token') || !!code,
    error: !code ? '' : code === 'otp_expired' ? 'That sign-in link has expired or was already used. Send yourself a new one.' : 'That sign-in didn’t finish. Please try again.',
  };
})();

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export type Role = 'customer' | 'companion';
export type Profile = { role: Role; full_name: string; dob: string; city: string; gender?: string };

/** Create the account row once, after role and basic profile (RLS lets a user create only their own). A companion starts hidden until approved. */
export async function createAccount(p: Profile): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return 'Your sign-in expired. Please sign in again.';
  const row = { user_id: session.user.id, name: p.full_name.trim().replace(/\s+/g, ' '), city: p.city, dob: p.dob, gender: p.gender || null };
  const { error } = p.role === 'companion'
    ? await supabase.from('companions').insert({ ...row, live: false })
    : await supabase.from('customers').insert(row);
  // 23505: the account is already there (a double tap, or another tab finished first), so carry on into it.
  return error && error.code !== '23505' ? 'We couldn’t create your account. Check your connection and try again.' : null;
}

/** Supabase's sign-in errors in plain words, with what to do next. */
export function authProblem(e: { code?: string; status?: number; name?: string }): string {
  switch (e.code) {
    case 'over_email_send_rate_limit': case 'over_request_rate_limit': case 'over_sms_send_rate_limit': return 'Too many sign-in messages were sent. Please try again in an hour.';
    case 'email_address_not_authorized': return 'We can’t email this address yet. Our team needs to finish the email setup.';
    case 'email_address_invalid': case 'validation_failed': return 'That address doesn’t look right. Check it and try again.';
    case 'otp_expired': return 'That code is wrong or has expired. Check it, or send a new one.';
  }
  if (e.status === 429) return 'Too many tries. Wait a minute and try again.';
  return e.name === 'AuthRetryableFetchError' || !e.status ? 'We couldn’t connect. Check your internet and try again.' : 'We couldn’t send it. Please try again in a few minutes.';
}
