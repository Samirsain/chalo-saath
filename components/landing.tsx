'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { Rail } from './rail';
import { CITY_SIZES, SKY, ThingStand, type ThingKey } from './scene';

/**
 * The first screen: Jaipur stands still while you swipe through what you could do there. The light changes with the object,
 * and the way in follows your choice. The page slides up over it.
 */
export function Hero({ items }: { items: { id: ThingKey; name: string; href: string }[] }) {
  const [now, setNow] = useState<ThingKey>('everyone');
  return (
    <section className="hero" style={{ backgroundColor: SKY[now] }}
      onFocus={e => { if (scrollY && e.target.matches(':focus-visible')) scrollTo({ top: 0 }); /* keyboard focus must not sit under the page */ }}>
      <Image src="/images/explore/bg-jaipur.webp" alt="" width={1536} height={1024} sizes={CITY_SIZES} preload fetchPriority="high" className="hero-city" />
      <div className="hero-copy relative px-(--gutter) text-center">
        <h1 className="mx-auto max-w-[11em] text-display">Good company for the places you want to go</h1>
        <p className="lead mx-auto mt-3 max-w-[34ch] text-ink-2 wide:mt-4 wide:max-w-none">Reviewed companions, public places, clear prices. Now in Jaipur.</p>
        <div id="hero-ways" className="mt-5 flex flex-col items-center justify-center gap-x-3 gap-y-1 wide:mt-6 wide:flex-row">
          {/* Not fetched ahead: the sign-in screen brings the whole Supabase client, which would slow the first paint. The links further down fetch it once you scroll. */}
          <Link href={items.find(i => i.id === now)!.href} prefetch={false} className="btn-primary min-h-13 w-full max-w-80 px-7 wide:w-auto">Find a companion</Link>
          <Link href="/signin?next=/partner" prefetch={false} className="btn min-h-11 text-ink hover:bg-surface/50 wide:min-h-13">Become a companion</Link>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-12 px-(--gutter)">
        <Rail label="What would you like to do?" className="hero-rail" items={items} value={now} onPick={i => setNow(i.id)}>
          {(i, on) => <ThingStand k={i.id} name={i.name} on={on} preload={i.id === 'everyone'} />}
        </Rail>
      </div>
    </section>
  );
}

/** Things further down ease in as they arrive, and on phones the way in follows you once the page has covered the first screen's button. The page itself is plain prebuilt HTML, readable without this. */
export function ScrollMotion({ href, label }: { href: string; label: string }) {
  const [dock, setDock] = useState(false);

  useEffect(() => {
    const heroWays = document.getElementById('hero-ways')!;
    const page = document.getElementById('page')!;
    const end = document.getElementById('end')!;

    // Hide only what is still below the screen, then bring each in once
    let waiting = matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : [...document.querySelectorAll<HTMLElement>('[data-rv]')].filter(el => el.getBoundingClientRect().top > innerHeight);
    waiting.forEach(el => { el.dataset.rv = 'wait'; });

    let frame = 0;
    const measure = () => {
      frame = 0;
      const ways = heroWays.getBoundingClientRect();
      setDock((page.getBoundingClientRect().top < ways.top || ways.bottom < 64) && end.getBoundingClientRect().top > innerHeight - 80);
      // Anything level with or above the screen's foot, so a fast flick never leaves a gap behind. Things arriving together follow by 55ms.
      const here = waiting.filter(el => el.getBoundingClientRect().top < innerHeight * 0.92);
      waiting = waiting.filter(el => !here.includes(el));
      here.forEach((el, i) => {
        el.dataset.rv = '';
        el.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: Math.min(i, 6) * 55, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
      });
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
    <div inert={!dock} className={`fixed inset-x-3 bottom-[calc(0.625rem+env(safe-area-inset-bottom))] z-(--z-sticky) mx-auto max-w-110 rounded-full bg-surface p-1.5 shadow-float transition-transform duration-500 ease-soft wide:hidden ${dock ? '' : 'translate-y-[160%]'}`}>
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
    <div className="rows">
      {items.map(({ id, q, a }) => {
        const on = open.includes(id);
        return (
          <div key={id} className="px-5">
            <h3 className="max-w-none">
              <button type="button" id={id} aria-expanded={on} aria-controls={`${id}-answer`} onClick={() => setOpen(o => (on ? o.filter(x => x !== id) : [...o, id]))}
                className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 rounded-md py-3 text-left text-[1.0625rem] leading-snug font-semibold tracking-normal text-ink">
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
