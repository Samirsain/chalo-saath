'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { addProfile, goLive } from '@/lib/live';
import { useDemo } from '@/lib/store';
import { Icon, type IconName } from './icons';

/**
 * The one door in front of every screen that needs an account: still checking, offline, signed out, sign-up unfinished,
 * or signed in on the other side of the app. `instead` is where a companion-only login goes from a customer screen.
 */
export function Gate({ side, title, next, instead, children }: { side?: 'customer' | 'companion'; title: string; next: string; instead?: string; children: React.ReactNode }) {
  const { ready, loadError, signedIn, needsAccount, me } = useDemo();
  const router = useRouter();
  const elsewhere = ready && signedIn && side === 'customer' && !me.customer ? (instead ?? '/partner') : null;
  useEffect(() => { if (elsewhere) router.replace(elsewhere); }, [elsewhere, router]);

  if (loadError && !ready) return (
    <Notice icon="lock" title="We couldn’t load your account" text="Check your internet connection. You are still signed in.">
      <button type="button" className="btn-primary min-h-12 px-6" onClick={() => void goLive(true)}>Try again</button>
    </Notice>
  );
  if (!ready || elsewhere) return <Skeleton />;
  if (!signedIn) return (
    <Notice icon="user" title={needsAccount ? 'Finish setting up your account' : title} text={needsAccount ? 'Two short steps are left: how you will use Chalo Saath, and your details.' : 'Sign in to see this. New here? It takes about a minute.'}>
      <Link href={`/signin?next=${encodeURIComponent(next)}`} className="btn-primary min-h-12 px-6">{needsAccount ? 'Continue' : 'Sign in'}</Link>
    </Notice>
  );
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

function Notice({ icon, title, text, children }: { icon: IconName; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="enter px-(--gutter) pt-14">
      <Icon name={icon} className="size-8 text-teal" />
      <h1 className="mt-4 text-display-s">{title}</h1>
      <p className="mt-2 mb-6 text-ink-2">{text}</p>
      {children}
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
