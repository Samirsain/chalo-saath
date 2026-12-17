import 'server-only';
import { createClient } from '@supabase/supabase-js';

const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

/** The admin console's database client. It uses the service key, so it lives only on the server; null until the key is set. */
export function adminDb() {
  const k = key();
  return k && !keyProblem() ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, k, { auth: { persistSession: false } }) : null;
}

/** Why the key can't work, in words the owner can act on; never shows the key itself. */
export function keyProblem(): string | null {
  const k = key();
  if (!k) return 'SUPABASE_SERVICE_ROLE_KEY is not set in Vercel.';
  if (k.startsWith('sb_secret_')) return null; // Supabase's newer secret key format
  if (k.startsWith('sb_publishable_')) return 'The key in Vercel is the publishable (public) key. Use the secret service_role key instead.';
  try {
    const role = JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString()).role;
    if (role === 'service_role') return null;
    return role === 'anon' ? 'The key in Vercel is the anon (public) key, not the service_role key.' : `The key in Vercel has the role "${role}", not service_role.`;
  } catch {
    return 'The key in Vercel isn’t a valid Supabase key. Copy it again, without quotes or spaces.';
  }
}
