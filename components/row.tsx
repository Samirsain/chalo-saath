'use client';
import { useEffect, useId, useRef } from 'react';
import { Icon, type IconName } from './icons';

/** One line of a settings list: what it is and its saved value. Details grow open underneath, and can't be reached while closed. `saved` confirms a change for a moment. */
export function Row({ icon, label, value, tone = 'plain', saved, open, onToggle, children }: { icon: IconName; label: string; value?: string; tone?: 'plain' | 'danger' | 'todo'; saved?: boolean; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  // Bring what just opened into view, once it has finished growing.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => ref.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 240);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <div ref={ref}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}
        className={`flex min-h-13 w-full items-center gap-3 px-(--gutter) text-left font-semibold transition-colors duration-(--dur-short) hover:bg-paper-2 active:bg-paper-2 focus-visible:-outline-offset-2 ${saved ? 'bg-success-50' : ''} ${tone === 'danger' ? 'text-error' : 'text-ink'}`}>
        <Icon name={icon} className={`size-5 shrink-0 ${tone === 'danger' ? '' : 'text-teal'}`} />
        <span className="shrink-0">{label}</span>
        <span role="status" className="min-w-0 flex-1 text-right text-sm font-normal">
          {saved ? <span className="pop inline-flex items-center gap-1 font-semibold text-success"><Icon name="check" className="size-4" />Saved</span>
            : value && <span className={`block truncate ${tone === 'todo' ? 'font-semibold text-marigold-ink' : 'text-muted'}`}>{value}</span>}
        </span>
        <Icon name="chevron" className={`size-4 shrink-0 text-muted transition-transform duration-(--dur-short) ease-out ${open ? 'rotate-90' : ''}`} />
      </button>
      <div id={id} inert={!open} className={`grid transition-[grid-template-rows,opacity] duration-(--dur-short) ease-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden"><div className="px-(--gutter) pt-1 pb-5 text-sm text-ink-2">{children}</div></div>
      </div>
    </div>
  );
}
