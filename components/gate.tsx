'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { addProfile, goLive } from '@/lib/live';
import { useDemo } from '@/lib/store';
import { Icon } from './icons';

/**
 * The one door in front of the app: guests (and people mid sign-up) go to the sign-in screen and come back to `next`.
 * `instead` is where a companion-only login goes from a customer screen.
 */
export function Gate({ side, next, instead = '/partner', children }: { side?: 'customer' | 'companion'; next: string; instead?: string; children: React.ReactNode }) {
  const { ready, loadError, signedIn, me } = useDemo();
  const router = useRouter();
  const to = !ready ? null : !signedIn ? `/signin?next=${encodeURIComponent(next)}` : side === 'customer' && !me.customer ? instead : null;
  useEffect(() => { if (to) router.replace(to); }, [to, router]);

  if (loadError && !ready) return (
    <div className="enter px-(--gutter) pt-14">
      <Icon name="lock" className="size-8 text-teal" />
      <h1 className="mt-4 text-display-s">We couldn’t load your account</h1>
      <p className="mt-2 mb-6 text-ink-2">Check your internet connection. You are still signed in.</p>
      <button type="button" className="btn-primary min-h-12 px-6" onClick={() => void goLive(true)}>Try again</button>
    </div>
  );
  if (!ready || to) return <Skeleton />;
  if (side === 'companion' && !me.companion) return <BecomeCompanion />;
  return <>{children}</>;
}

/** A quiet outline of a screen while the session is checked, so nobody sees the wrong account first. */
export function Skeleton() {
  return (
    <div className="px-(--gutter) pt-8" role="status">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className="animate-pulse space-y-4">
        <div className="h-7 w-2/5 rounded-md bg-paper-2" />
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="flex items-center gap-3 border-t border-rule pt-4">
            <div className="size-12 rounded-full bg-paper-2" />
            <div className="flex-1 space-y-2"><div className="h-4 w-3/5 rounded bg-paper-2" /><div className="h-3 w-4/5 rounded bg-paper-2" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A signed-in customer opening the companion side: the same login can hold both profiles. */
function BecomeCompanion() {
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <form className="enter px-(--gutter) pt-10" onSubmit={async e => {
      e.preventDefault();
      if (!agree) return setErr('Please agree to the Code of Conduct first.');
      setBusy(true);
      const failed = await addProfile('companion'); // on success the store has a companion id and this screen gives way to the dashboard
      if (failed) { setErr(failed); setBusy(false); }
    }}>
      <h1 className="text-display-s">Become a companion</h1>
      <p className="mt-2 text-ink-2">Keep the same login. You can switch between booking outings and hosting them at any time.</p>
      <ul className="mt-6 divide-y divide-rule border-y border-rule">
        {([['user', 'We copy your name, city and age from your account.'], ['id', 'You add photos, activities, rates and hours.'], ['check', 'Your profile stays hidden until our team approves it.']] as const).map(([icon, text]) => (
          <li key={text} className="flex gap-3 py-3.5 text-ink-2"><Icon name={icon} className="mt-0.5 size-5 shrink-0 text-teal" />{text}</li>
        ))}
      </ul>
      <label className="mt-5 flex min-h-11 cursor-pointer gap-3 text-sm text-ink-2">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={agree} onChange={e => { setAgree(e.target.checked); setErr(''); }} aria-describedby={err ? 'apply-err' : undefined} />
        <span>I agree to the <Link className="link" href="/companions/join#conduct">Code of Conduct</Link>: public places only, and strictly platonic.</span>
      </label>
      {err && <p id="apply-err" role="alert" className="mt-2 text-sm text-error">{err}</p>}
      <button className="btn-primary mt-5 min-h-12 w-full" disabled={busy}>{busy ? 'Setting up…' : 'Start my companion profile'}</button>
      <Link href="/account" className="btn-ghost mt-2 min-h-12 w-full">Not now</Link>
    </form>
  );
}
