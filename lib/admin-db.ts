import 'server-only';
import { createClient } from '@supabase/supabase-js';

/** The admin console's database client. It uses the service key, so it lives only on the server; null until the key is set. */
export function adminDb() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return key ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } }) : null;
}
