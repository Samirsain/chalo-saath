'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ME_COMPANION } from '@/lib/data';
import { useDemo, resetDemo } from '@/lib/store';
import { Icon, type IconName } from './icons';
import { Logo } from './ui';

const barLink = 'inline-flex min-h-8 items-center underline underline-offset-2 hover:text-accent-ink';

export function PrototypeBar() {
  const router = useRouter();
  return (
    <div className="on-dark bg-ink px-(--gutter) text-xs text-accent-ink/85">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-0.5">
        <span><strong className="text-focus-on-dark">Prototype:</strong> sample data</span>
        <span className="flex items-center gap-2.5">
          View as <Link className={barLink} href="/outings">Customer</Link>
          <Link className={barLink} href="/partner">Companion</Link>
          <Link className={barLink} href="/admin">Admin</Link>
        </span>
        <button type="button" className={`ml-auto ${barLink}`} onClick={() => { resetDemo(); router.push('/'); }}>
          Reset demo
        </button>
      </div>
    </div>
  );
}

/** The app's top bar: the wordmark, and Sign in when signed out. Everything else lives in the tab bar. */
export function SiteHeader() {
  const { signedIn } = useDemo();
  return (
    <header className="sticky top-0 z-(--z-sticky-nav) border-b border-rule bg-paper">
      <div className="flex h-14 items-center justify-between gap-4 px-(--gutter)">
        <Logo size={32} />
        {!signedIn && <Link href="/signin" className="btn-primary min-h-10 px-4">Sign in</Link>}
      </div>
    </header>
  );
}

type Tab = { href: string; label: string; icon: IconName; badge?: number; match?: (p: string) => boolean };

/** Bottom tab bar, like a phone app. Detail screens with their own bottom bar (profile, booking, an open outing) hide it. */
export function TabBar() {
  const path = usePathname();
  const { signedIn, bookings } = useDemo();
  if (['/admin', '/signin', '/book/', '/c/'].some(p => path.startsWith(p)) || /^\/outings\/[^/]+/.test(path)) return null;

  const partner = path.startsWith('/partner');
  const pending = bookings.filter(b => b.companionId === ME_COMPANION && b.status === 'requested').length;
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
