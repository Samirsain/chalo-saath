// On its own, without the Supabase client, so the header can read it on the landing page before that client is fetched.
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
