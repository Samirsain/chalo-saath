'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './icons';

/**
 * Everything on the landing page that answers to scrolling: things ease in as they arrive, the step line fills,
 * and on phones the way in follows you once the hero's button is gone. The page itself stays plain prebuilt HTML, readable without this.
 */
export function ScrollMotion({ href, label }: { href: string; label: string }) {
  const [dock, setDock] = useState(false);

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const steps = document.getElementById('steps')!;
    const items = [...steps.querySelectorAll<HTMLElement>('.step')];
    const heroWays = document.getElementById('hero-ways')!;
    const end = document.getElementById('end')!;

    // Hide only what is still below the screen, then bring each in once
    // Where CSS already stands a thing up with the scroll (.stand in landing.css), it is left alone.
    const driven = (el: Element) => (getComputedStyle(el).getPropertyValue('animation-timeline') || 'auto') !== 'auto';
    let waiting = calm ? [] : [...document.querySelectorAll<HTMLElement>('[data-rv]')].filter(el => el.getBoundingClientRect().top > innerHeight && !driven(el));
    waiting.forEach(el => { el.dataset.rv = 'wait'; });

    let frame = 0;
    const measure = () => {
      frame = 0;
      const vh = innerHeight;
      // Shown between the hero's buttons and the closing card, and never over the footer
      setDock(heroWays.getBoundingClientRect().bottom < 64 && end.getBoundingClientRect().top > vh - 80);
      if (calm) return;
      // Anything level with or above the screen's foot, so a fast flick never leaves a gap behind. Things arriving together follow by 55ms.
      const here = waiting.filter(el => el.getBoundingClientRect().top < vh * 0.92);
      waiting = waiting.filter(el => !here.includes(el));
      here.forEach((el, i) => {
        el.dataset.rv = '';
        el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: Math.min(i, 6) * 55, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      });
      // Stacked, the line's tip follows a point 70% down the screen; side by side, it fills as the row rises
      const down = items[items.length - 1].offsetTop - items[0].offsetTop;
      const across = items[items.length - 1].offsetLeft - items[0].offsetLeft;
      const travel = down || vh * 0.4;
      const p = Math.min(1, Math.max(0, (vh * 0.7 - steps.getBoundingClientRect().top) / travel));
      steps.style.setProperty('--p', p.toFixed(3));
      steps.style.setProperty('--x', `${Math.round(across * p)}px`);
      steps.style.setProperty('--y', `${Math.round(down * p)}px`);
      items.forEach((li, i) => li.toggleAttribute('data-off', p === 0 || p < (i / (items.length - 1)) * 0.98));
    };
    const onScroll = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);

    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
      waiting.forEach(el => { el.dataset.rv = ''; });
    };
  }, []);

  return (
    <div inert={!dock} className={`dock fixed inset-x-0 bottom-0 z-(--z-sticky) border-t border-rule px-(--gutter) pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-transform duration-500 ease-soft wide:hidden ${dock ? '' : 'translate-y-[110%]'}`}>
      <Link href={href} prefetch={dock ? null : false} className="btn-primary min-h-13 w-full">{label}</Link>
    </div>
  );
}

/** The questions. A link to #q-… anywhere on the page (the promise tiles) scrolls to that answer and opens it. */
export function Questions({ items }: { items: { id: string; q: string; a: string }[] }) {
  const [open, setOpen] = useState<string[]>([]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const id = (e.target as Element).closest('a[href^="#q-"]')?.getAttribute('href')?.slice(1);
      if (!id) return;
      e.preventDefault();
      setOpen(o => (o.includes(id) ? o : [...o, id]));
      const button = document.getElementById(id)!;
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'center' });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <div className="border-b border-rule">
      {items.map(({ id, q, a }) => {
        const on = open.includes(id);
        return (
          <div key={id} data-rv="" className="border-t border-rule">
            <h3 className="max-w-none">
              <button type="button" id={id} aria-expanded={on} aria-controls={`${id}-answer`} onClick={() => setOpen(o => (on ? o.filter(x => x !== id) : [...o, id]))}
                className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 rounded-md py-3 text-left font-body text-[1.0625rem] leading-snug font-semibold tracking-normal text-ink">
                {q}
                <span className={`grid size-8 shrink-0 place-items-center rounded-full transition-[rotate,background-color,color] duration-500 ease-spring ${on ? 'rotate-45 bg-teal text-accent-ink' : 'bg-teal-50 text-teal-700'}`}><Icon name="plus" className="size-5" /></span>
              </button>
            </h3>
            <div id={`${id}-answer`} role="region" aria-labelledby={id} inert={!on} className="answer" data-open={on || undefined}>
              <div><p className="max-w-[60ch] pb-5 text-ink-2">{a}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
