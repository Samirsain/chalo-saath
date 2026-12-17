// The one Supabase client for the browser. Only the public URL and anon key: Row Level Security protects the data.
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

/** After sign-in: make sure this login has a customer row (RLS lets a user create only their own). */
export async function ensureCustomer(email: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data } = await supabase.from('customers').select('id').eq('user_id', user.id).maybeSingle();
  if (!data) await supabase.from('customers').insert({ user_id: user.id, name: email.split('@')[0] });
}
