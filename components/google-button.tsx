'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

// Public by design: Google ties it to our own web address. Also listed in Supabase > Authentication > Google.
const CLIENT_ID = '336998335698-dc6fd13dri1tk6mjq2k5bkjq9metg5ci.apps.googleusercontent.com';
type Google = { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void } } };

let script: Promise<void> | null = null;
const loadGoogle = () => (script ??= new Promise<void>((ok, fail) => {
  const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true, onload: () => ok(), onerror: () => { script = null; s.remove(); fail(new Error('Google script')); } });
  document.head.append(s);
}));
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

/**
 * Google's own button, on our own page: people see our address on Google's screen, not Supabase's, and no client secret is involved.
 * If Google's script is blocked, a plain button takes the older route through Supabase.
 */
export function GoogleButton({ onError, onRedirect }: { onError: (text: string) => void; onRedirect: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const report = useRef(onError);
  useEffect(() => { report.current = onError; });
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      await loadGoogle();
      // Google signs the hash into its answer; Supabase checks it against the original, so an old answer can't be reused.
      const nonce = crypto.randomUUID();
      const hashed = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)));
      if (gone || !box.current) return;
      const { id } = (window as unknown as { google: Google }).google.accounts;
      id.initialize({
        client_id: CLIENT_ID, nonce: hashed,
        callback: async ({ credential }: { credential: string }) => {
          report.current('');
          const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: credential, nonce });
          if (error) report.current('Google sign-in didn’t finish. Please try again.');
        },
      });
      id.renderButton(box.current, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'center', width: Math.min(400, box.current.clientWidth) });
    })().catch(() => { if (!gone) setBlocked(true); });
    return () => { gone = true; };
  }, []);

  if (blocked) return <button type="button" className="btn-ghost min-h-12 w-full" onClick={onRedirect}>Continue with Google</button>;
  return <div ref={box} className="grid min-h-11 w-full place-items-center" />;
}
