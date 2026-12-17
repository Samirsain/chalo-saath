// The one Supabase client for the browser. Only the public URL and anon key: Row Level Security protects the data.
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export type Role = 'customer' | 'companion';
export type Profile = { role: Role; full_name: string; dob: string; city: string; gender?: string };

/** Which account this login already has, if any. */
export async function findAccount(): Promise<Role | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: c } = await supabase.from('companions').select('id').eq('user_id', user.id).maybeSingle();
  if (c) return 'companion';
  const { data: u } = await supabase.from('customers').select('id').eq('user_id', user.id).maybeSingle();
  return u ? 'customer' : null;
}

/** Create the account row once, after role and basic profile (RLS lets a user create only their own). A companion starts hidden until approved. */
export async function createAccount(p: Profile): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'Your sign-in expired. Please sign in again.';
  const base = { user_id: user.id, name: p.full_name.trim(), city: p.city, dob: p.dob };
  const { error } = p.role === 'companion'
    ? await supabase.from('companions').insert({ ...base, gender: p.gender || null, live: false })
    : await supabase.from('customers').insert({ ...base, gender: p.gender || null });
  return error ? 'We couldn’t create your account. Please try again.' : null;
}
