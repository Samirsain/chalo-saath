// Admin lock: the password lives only in the ADMIN_PASSWORD env var; the cookie holds a SHA-256 token of it, never the password.
export async function tokenFor(password: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`chalo-admin:${password}`));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}

/** The token a signed-in admin's cookie must match, or null when no password is set (admin stays locked). */
export async function adminToken(): Promise<string | null> {
  const pw = process.env.ADMIN_PASSWORD;
  return pw ? tokenFor(pw) : null;
}

export const ADMIN_COOKIE = 'chalo_admin';
