'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const COLS = [
  { title: 'Book', links: [['Explore companions', '/explore'], ['How it works', '/how-it-works'], ['My outings', '/outings']] },
  { title: 'Companions', links: [['Become a companion', '/companions/join'], ['Companion dashboard', '/partner'], ['Code of Conduct', '/safety#conduct']] },
  { title: 'Trust', links: [['Safety', '/safety'], ['Terms', '/legal#terms'], ['Privacy', '/legal#privacy'], ['Grievance Officer', '/legal#grievance']] },
];
const SHOWN_ON = ['/how-it-works', '/safety', '/companions', '/legal'];

/** Letter close, compact: only under Home and the info screens, never under an app screen. */
export function SiteFooter() {
  const path = usePathname();
  if (path !== '/' && !SHOWN_ON.some(p => path.startsWith(p))) return null;
  const wide = path === '/'; // the landing page is the one full-width page
  return (
    <footer className={`on-dark bg-deep pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))] text-accent-ink/85 ${wide ? 'wide:pt-16' : ''}`}>
      <div className="mx-auto max-w-(--container) px-(--gutter)">
        <div className={wide ? 'wide:grid wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] wide:gap-16' : ''}>
          <div>
            <p className="footer-line max-w-[24ch] font-display text-xl leading-tight font-bold text-balance text-accent-ink">Good company for the places you want to go.</p>
            <p className="mt-2 max-w-[44ch] text-sm">Reviewed companions, public places, clear prices. In an emergency, call <a className="font-semibold text-accent-ink underline underline-offset-4" href="tel:112">112</a>.</p>
          </div>
          <nav className={`mt-8 grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-x-4 gap-y-6 ${wide ? 'wide:mt-0' : ''}`} aria-label="Footer">
            {COLS.map(c => (
              <div key={c.title}>
                <p className="text-sm text-accent-ink/70">{c.title}</p>
                <ul className="mt-1">
                  {c.links.map(([label, href]) => (
                    <li key={href}><Link className="inline-flex min-h-10 items-center text-sm text-accent-ink hover:underline hover:underline-offset-4" href={href}>{label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2 border-t border-accent-ink/20 pt-5">
          <Link href="/" className="font-wordmark text-lg font-bold tracking-tight" aria-label="Chalo Saath home"><span className="text-accent-ink">chalo</span> <span className="text-marigold">saath</span></Link>
          <p className="text-xs text-accent-ink/70">© 2026 Chalo Saath</p>
        </div>
      </div>
    </footer>
  );
}
