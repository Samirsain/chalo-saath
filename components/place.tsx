'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { placeLine, placeOf, type Booking } from '@/lib/data';
import { Icon } from './icons';
import type { MapProps } from './place-map';

/** Fills its box (give the parent a height and `relative`). A map that can't load says so and the rest of the screen keeps working. */
export const PlaceMap = dynamic<MapProps>(() => import('./place-map').catch(() => ({ default: MapFailed })), { ssr: false, loading: () => <div className="absolute inset-0 animate-pulse bg-paper-2" /> });

export function MapFailed() {
  return <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-paper-2 p-6 pt-16 text-center text-sm text-ink-2"><Icon name="pin" className="size-6 text-teal" />The map couldn’t load. Everything else on this screen still works.</div>;
}

type Where = Pick<Booking, 'venueId' | 'place' | 'note'>;

/** The meeting place as both people see it: the map, the name, where exactly to meet, and directions. `folded` keeps the map closed until asked, for lists. */
export function PlaceCard({ b, folded = false, directions = true }: { b: Where; folded?: boolean; directions?: boolean }) {
  const [open, setOpen] = useState(!folded);
  const p = placeOf(b);
  const to = p.at ? `${p.at[1]},${p.at[0]}` : placeLine(p);
  return (
    <div className={`overflow-hidden text-sm ${folded ? 'rounded-2xl bg-paper' : 'card'}`}>
      {p.at && open && <div className="enter relative h-40"><PlaceMap centre={p.at} at={p.at} label={`Map of ${p.name}`} /></div>}
      <div className="space-y-2 p-3.5">
        <p className="flex gap-2.5"><Icon name="pin" className="mt-0.5 size-5 shrink-0 text-teal" /><span className="min-w-0"><span className="block font-semibold break-words text-ink">{p.name}</span>{p.area && !p.name.includes(p.area) && <span className="block text-muted">{p.area}</span>}</span></p>
        {b.note && <p className="ml-7.5 break-words whitespace-pre-line text-ink-2">{b.note}</p>}
        {(directions || (p.at && !open)) && (
          <p className="ml-7.5 flex flex-wrap gap-x-5">
            {p.at && !open && <button type="button" className="link inline-flex min-h-11 items-center font-semibold" onClick={() => setOpen(true)}>See on map</button>}
            {directions && <a className="link inline-flex min-h-11 items-center font-semibold" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}`}>Get directions</a>}
          </p>
        )}
      </div>
    </div>
  );
}
