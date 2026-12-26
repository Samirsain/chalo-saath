'use client';
import { useEffect, useEffectEvent, useId, useRef } from 'react';

const REST = 120; // ms without movement before the row counts as settled

/**
 * A row of cards to choose one from. Swipe: the card that comes to rest in the middle is chosen, once the finger is up.
 * Tap or arrow keys: the chosen card travels to the middle. A swipe that falls back to where it began chooses nothing.
 * The cards are native radio buttons, so focus alone never chooses. The growing and shrinking is CSS (`rail` in globals.css).
 */
export function Rail<T extends { id: string; closed?: boolean }>({ label, items, value, onPick, className, children }: {
  label: string; items: T[]; value?: string; onPick: (item: T) => void;
  className: string; // set --card, the width of one card
  children: (item: T, on: boolean) => React.ReactNode;
}) {
  const name = useId();
  const row = useRef<HTMLDivElement>(null);
  const shown = useRef(false);

  const rested = useEffectEvent((i: number) => {
    const it = items[i];
    if (it && !it.closed && it.id !== value) onPick(it);
  });

  useEffect(() => {
    const el = row.current!;
    let down = false, swiped = false, from = 0, t: ReturnType<typeof setTimeout>;
    const middle = () => {
      const mid = el.scrollLeft + el.clientWidth / 2;
      const off = ([...el.children] as HTMLElement[]).map(k => Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid));
      return off.indexOf(Math.min(...off));
    };
    const begin = () => { if (!swiped) from = middle(); };
    const rest = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (!swiped || down) return;
        swiped = false;
        if (middle() !== from) rested(middle());
      }, REST);
    };
    const stop = new AbortController();
    const on = (types: string, fn: (e: Event) => void) => types.split(' ').forEach(k => el.addEventListener(k, fn, { passive: true, signal: stop.signal }));
    on('touchstart', () => { begin(); down = true; });
    on('touchend touchcancel', () => { down = false; rest(); });
    on('wheel', e => { const { deltaX, deltaY, shiftKey } = e as WheelEvent; if (shiftKey || Math.abs(deltaX) > Math.abs(deltaY)) { begin(); swiped = true; } });
    on('scroll', () => { if (down) swiped = true; rest(); }); // a scroll that we started ourselves is not a swipe
    return () => { clearTimeout(t); stop.abort(); };
  }, []);

  // Chosen by a tap, a key or somewhere else on the screen: bring that card to the middle.
  const at = items.findIndex(i => i.id === value);
  useEffect(() => {
    const el = row.current!, card = el.children[at] as HTMLElement | undefined;
    const jump = !shown.current || matchMedia('(prefers-reduced-motion: reduce)').matches;
    shown.current = true;
    if (card) el.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2, behavior: jump ? 'instant' : 'smooth' });
  }, [at]);

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div ref={row} className={`rail ${className}`}>
        {items.map((it, i) => (
          <label key={it.id} className="rail-card">
            <input type="radio" name={name} className="absolute inset-0 -z-10 opacity-0" checked={i === at} disabled={it.closed} onChange={() => onPick(it)} />
            {children(it, i === at)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
