'use client';
import { addTransitionType, startTransition, useRef, ViewTransition } from 'react';

/** Tabs in one track, with a white thumb that slides to the chosen one. Arrow keys move between them. */
export function Tabs<T extends string>({ tabs, value, onChange, label, count }: { tabs: readonly T[]; value: T; onChange: (t: T) => void; label: string; count?: Partial<Record<T, number>> }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = tabs.indexOf(value);
  // The new panel comes in from the side you moved towards (classes shared with screen changes, in globals.css).
  const pick = (n: number) => { if (n !== at) startTransition(() => { addTransitionType(n > at ? 'tab-next' : 'tab-back'); onChange(tabs[n]); }); };
  const go = (i: number) => { const n = (i + tabs.length) % tabs.length; pick(n); refs.current[n]?.focus(); };
  return (
    <div role="tablist" aria-label={label} className="relative mx-(--gutter) grid rounded-full bg-paper-2 p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      onKeyDown={e => { if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); }}>
      <span aria-hidden="true" className="absolute inset-y-1 left-1 rounded-full bg-surface shadow-thumb transition-transform duration-(--dur-long) ease-soft" style={{ width: `calc((100% - 0.5rem) / ${tabs.length})`, transform: `translateX(${at * 100}%)` }} />
      {tabs.map((t, i) => (
        <button key={t} ref={el => { refs.current[i] = el; }} type="button" role="tab" id={`tab-${t}`} aria-selected={value === t} tabIndex={value === t ? 0 : -1} onClick={() => pick(i)}
          className={`relative min-h-11 rounded-full text-sm font-semibold transition-[color,scale] duration-(--dur-short) active:scale-[0.96] ${value === t ? 'text-ink' : 'text-muted hover:text-ink'}`}>
          {t}{count?.[t] ? <span className="ml-1.5 font-normal tabular-nums">{count[t]}</span> : null}
        </button>
      ))}
    </div>
  );
}

const SLIDE = { 'tab-next': 'nav-forward', 'tab-back': 'nav-back', default: 'none' };
/** The panel under Tabs. Give it key={tab}: the old panel leaves and the new one slides in. The minimum height stops the page jumping between long and short tabs. */
export function TabPanel({ tab, className = '', children }: { tab: string; className?: string; children: React.ReactNode }) {
  return <ViewTransition enter={SLIDE} exit={SLIDE} default="none"><div role="tabpanel" aria-labelledby={`tab-${tab}`} className={`min-h-[55dvh] ${className}`}>{children}</div></ViewTransition>;
}
