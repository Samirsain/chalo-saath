// The one Supabase client for the browser. Only the public URL and anon key: Row Level Security protects the data.
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export type Role = 'customer' | 'companion';

/** Details asked at sign-up; Supabase keeps them on the login until the account row exists. */
export type SignUpDetails = { role: Role; full_name: string; city: string; gender?: string; languages?: string[]; activities?: string[] };

/**
 * After sign-in: make sure this login has its account row (RLS lets a user create only their own).
 * A companion's profile starts hidden (live = false) until a person approves it. Returns the role.
 */
export async function ensureAccount(): Promise<Role | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const d = user.user_metadata as Partial<SignUpDetails>;
  const name = d.full_name?.trim() || user.email?.split('@')[0] || 'Member';

  const { data: companion } = await supabase.from('companions').select('id').eq('user_id', user.id).maybeSingle();
  if (companion) return 'companion';
  const { data: customer } = await supabase.from('customers').select('id').eq('user_id', user.id).maybeSingle();
  if (customer) return 'customer';

  if (d.role === 'companion') {
    const activities = Object.fromEntries((d.activities ?? []).map(k => [k, 400])); // starting rate; the companion sets it in their profile
    await supabase.from('companions').insert({ user_id: user.id, name, city: d.city ?? 'jaipur', gender: d.gender, languages: d.languages ?? [], activities, live: false });
    return 'companion';
  }
  await supabase.from('customers').insert({ user_id: user.id, name, city: d.city ?? 'jaipur' });
  return 'customer';
}
