'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { setLocal, useDemo } from '@/lib/store';
import { goGuest, goLive, loadCompanions } from '@/lib/live';
import { supabase } from '@/lib/supabase';
import { Icon, type IconName } from './icons';
import { Logo } from './ui';

/** The app's top bar: the wordmark, and Sign in when signed out. Everything else lives in the tab bar. */
export function SiteHeader() {
  const path = usePathname();
  const { signedIn, syncError } = useDemo();
  // One place notices the session, wherever a sign-in or confirm link lands: load the real account, or show a signed-out app.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_REVIEW_DEMO) return; // local design review only: keep the sample data, skip Supabase
    void loadCompanions();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) goGuest();
      else if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) setTimeout(() => void goLive(), 0); // outside the auth callback, as supabase-js asks
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (path === '/signin') return null;
  return (
    <header className="sticky top-0 z-(--z-sticky-nav) border-b border-rule bg-paper">
      <div className="flex h-14 items-center justify-between gap-4 px-(--gutter)">
        <Logo size={32} />
        {!signedIn && path !== '/signin' && <Link href="/signin" className="btn-primary min-h-10 px-4">Sign in</Link>}
      </div>
      {syncError && (
        <p role="alert" className="flex items-center justify-between gap-3 bg-error-50 px-(--gutter) py-2 text-sm text-error-700">
          {syncError}<button type="button" className="link shrink-0" onClick={() => setLocal({ syncError: undefined })}>Dismiss</button>
        </p>
      )}
    </header>
  );
}

type Tab = { href: string; label: string; icon: IconName; badge?: number; match?: (p: string) => boolean };

/** Bottom tab bar, like a phone app. Detail screens with their own bottom bar (profile, booking, an open outing) hide it. */
export function TabBar() {
  const path = usePathname();
  const { signedIn, bookings, me } = useDemo();
  if (['/admin', '/signin', '/book/', '/c/'].some(p => path.startsWith(p)) || /^\/outings\/[^/]+/.test(path)) return null;

  const partner = path.startsWith('/partner');
  const pending = bookings.filter(b => b.companionId === me.companion && b.status === 'requested').length;
  const tabs: Tab[] = partner
    ? [
        { href: '/partner', label: 'Dashboard', icon: 'home', match: p => p === '/partner' },
        { href: '/partner/requests', label: 'Requests', icon: 'calendar', badge: pending },
        { href: '/partner/profile', label: 'Profile', icon: 'user' },
        { href: '/partner/earnings', label: 'Earnings', icon: 'wallet' },
      ]
    : [
        { href: '/', label: 'Home', icon: 'home', match: p => p === '/' || ['/how-it-works', '/safety', '/companions', '/legal'].some(x => p.startsWith(x)) },
        { href: '/explore', label: 'Explore', icon: 'search' },
        { href: '/outings', label: 'Outings', icon: 'calendar' },
        { href: '/messages', label: 'Messages', icon: 'chat' },
        signedIn ? { href: '/account', label: 'Account', icon: 'user' } : { href: '/signin', label: 'Sign in', icon: 'user' },
      ];

  return (
    <nav aria-label={partner ? 'Companion' : 'Main'} className="fixed inset-x-0 bottom-0 z-(--z-sticky-nav) mx-auto max-w-(--container) border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)]">
      <ul className="grid h-(--tabbar)" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(t => {
          const on = t.match ? t.match(path) : path === t.href || path.startsWith(t.href + '/');
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? 'page' : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-xs transition-colors duration-(--dur-micro) ${on ? 'font-semibold text-teal-700' : 'text-muted hover:text-ink'}`}>
                <Icon name={t.icon} className="size-6" />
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
