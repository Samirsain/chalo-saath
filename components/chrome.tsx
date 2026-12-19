'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { lapsed } from '@/lib/rules';
import { setLocal, useDemo, useNow } from '@/lib/store';
import { landing } from '@/lib/arrival';
import { Icon, type IconName } from './icons';
import { Logo } from './ui';

/** The top bar: the wordmark, and Sign in for visitors. Everything else lives in the tab bar. */
export function SiteHeader() {
  const path = usePathname();
  const router = useRouter();
  const { signedIn, syncError, ready, needsAccount, me } = useDemo();
  const home = me.customer ? '/explore' : '/partner';
  // One place notices the session, wherever a sign-in or confirm link lands: load the real account, or show a signed-out app.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_REVIEW_DEMO) return; // local design review only: keep the sample data, skip Supabase
    let stop = () => {}, gone = false;
    const listen = async () => {
      try {
        const [{ supabase }, { goGuest, goLive }] = await Promise.all([import('@/lib/supabase'), import('@/lib/live')]);
        if (gone) return;
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) goGuest();
          else if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) setTimeout(() => void goLive(), 0); // outside the auth callback, as supabase-js asks
        });
        stop = () => data.subscription.unsubscribe();
      } catch { setLocal({ loadError: true }); }
    };
    // A visitor who has just landed doesn't need the Supabase client yet: it comes with their first scroll, tap or key, or after 8 seconds. Everywhere else, and for sign-in links, it starts at once.
    if (location.pathname !== '/' || landing.fromLink) { void listen(); return () => { gone = true; stop(); }; }
    const signs = ['scroll', 'pointerdown', 'keydown', 'click'];
    const begin = () => { drop(); void listen(); };
    const timer = setTimeout(begin, 8000);
    const drop = () => { clearTimeout(timer); signs.forEach(t => removeEventListener(t, begin, true)); };
    signs.forEach(t => addEventListener(t, begin, { capture: true, passive: true }));
    return () => { gone = true; drop(); stop(); };
  }, []);
  // An email link can land on any page. If it failed, or the sign-up isn't finished, the sign-in screen takes over from there.
  const resume = path !== '/signin' && landing.fromLink && (!!landing.error || needsAccount);
  useEffect(() => { if (resume) { landing.fromLink = false; router.replace('/signin'); } }, [resume, router]);
  // The landing page is for visitors. Signed in, the app opens instead (the script on the page does the same before the first paint).
  const enter = path === '/' && ready && signedIn;
  useEffect(() => { if (enter) router.replace(home); }, [enter, home, router]);
  if (path === '/signin') return null;
  const onLanding = path === '/';
  return (
    <header style={{ viewTransitionName: 'app-header' }} className="site-header sticky top-0 z-(--z-sticky-nav) border-b border-rule bg-paper">
      <div className={`mx-auto flex max-w-(--container) items-center justify-between gap-4 px-(--gutter) ${onLanding ? 'h-16' : 'h-14'}`}>
        <Logo size={32} href={signedIn ? home : '/'} prefetch={onLanding ? false : undefined} />
        {onLanding && (
          <nav className="ml-auto hidden gap-2 wide:flex" aria-label="On this page">
            {SECTIONS.map(([label, href]) => <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-full px-3 text-[0.9375rem] font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-teal-700">{label}</a>)}
          </nav>
        )}
        {(onLanding || ready) && !signedIn && <Link href="/signin" prefetch={onLanding ? false : null} className="btn-primary min-h-10 px-4">{needsAccount ? 'Finish sign-up' : 'Sign in'}</Link>}
      </div>
      {syncError && (
        <p role="alert" className="enter flex items-center justify-between gap-3 bg-error-50 px-(--gutter) py-2 text-sm text-error-700">
          {syncError}<button type="button" className="link shrink-0" onClick={() => setLocal({ syncError: undefined })}>Dismiss</button>
        </p>
      )}
    </header>
  );
}

/** The landing page's own sections, on wide screens. */
const SECTIONS = [['How it works', '#how'], ['Safety', '#safety'], ['Questions', '#questions']];

type Tab = { href: string; label: string; icon: IconName; badge?: number; match?: (p: string) => boolean };

/** Bottom tab bar, like a phone app, for signed-in people only. Detail screens with their own bottom bar (profile, booking, an open outing) hide it. */
export function TabBar() {
  const path = usePathname();
  const { signedIn, bookings, me } = useDemo();
  const now = useNow();
  if (['/admin', '/signin', '/book/', '/c/'].some(p => path.startsWith(p)) || /^\/outings\/[^/]+/.test(path)) return null;

  if (!signedIn) return <span hidden data-no-tabs />; // layout.tsx drops the space kept for the bar

  // The companion side has its own tabs. A login with both profiles sees them under /partner; a companion-only login sees them everywhere.
  const partner = !!me.companion && (!me.customer || path.startsWith('/partner'));
  const pending = bookings.filter(b => b.companionId === me.companion && b.status === 'requested' && !lapsed(b, now)).length;
  const tabs: Tab[] = partner
    ? [
        { href: '/partner', label: 'Dashboard', icon: 'home', match: p => p === '/partner' },
        { href: '/partner/requests', label: 'Requests', icon: 'calendar', badge: pending },
        { href: '/partner/messages', label: 'Messages', icon: 'chat' },
        { href: '/partner/earnings', label: 'Earnings', icon: 'wallet' },
        { href: '/partner/profile', label: 'Profile', icon: 'user' },
      ]
    : [
        { href: '/explore', label: 'Explore', icon: 'search' },
        { href: '/outings', label: 'Outings', icon: 'calendar' },
        { href: '/messages', label: 'Messages', icon: 'chat' },
        { href: '/account', label: 'Account', icon: 'user' },
      ];

  return (
    <nav style={{ viewTransitionName: 'app-tabs' }} aria-label={partner ? 'Companion' : 'Main'} className="fixed inset-x-0 bottom-0 z-(--z-sticky-nav) mx-auto max-w-(--container) border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)]">
      <ul className="enter grid h-(--tabbar)" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(t => {
          const on = t.match ? t.match(path) : path === t.href || path.startsWith(t.href + '/');
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? 'page' : undefined}
                className={`group relative flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors duration-(--dur-micro) ${on ? 'font-semibold text-teal-700' : 'text-muted hover:text-ink'}`}>
                <Icon name={t.icon} className={`size-6 transition-[fill,scale] duration-(--dur-short) ease-out group-active:scale-90 ${on ? 'fill-teal-100' : 'fill-transparent'}`} />
                {t.label}
                {t.badge ? <span className="absolute top-2 left-1/2 ml-2 min-w-5 rounded-full bg-marigold-ink px-1 text-center text-xs leading-5 font-semibold text-accent-ink">{t.badge}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
