'use client';
// The moving map. The engine is heavy, so screens reach this file only through PlaceMap in place.tsx, which loads it when a map is shown.
// Map pictures: OpenFreeMap (OpenStreetMap data, no key). The pin stays in the middle and the map moves under it.
import 'maplibre-gl/dist/maplibre-gl.css';
import { AttributionControl, Map as Engine, Marker, setWorkerUrl } from 'maplibre-gl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { LngLat } from '@/lib/data';
import { km } from '@/lib/rules';
import { Icon } from './icons';
import { MapFailed } from './place';

setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);

const EXACT = 14; // zoomed out further than this, the pin can't point at one place
const CLOSE = 16.2;
const SAME = 0.008; // 8 metres

export type MapProps = {
  centre: LngLat; // where the map opens when there is no meeting point yet
  at?: LngLat; // the meeting point; the map flies there when it changes
  pins?: { id: string; name: string; at: LngLat }[];
  onPin?: (id: string) => void;
  chosen?: string; // the pin that is the meeting point; it gives way to the big one
  name?: string; // shown over the big pin once the map has come to rest
  foot?: number; // height in px of what lies over the map's lower edge
  fit?: string; // when this changes, step back so that the first pins can be seen
  onMove?: (at: LngLat | null) => void; // makes the map movable; null while it is too far out to mean one place
  label: string;
};

export default function PlaceMap({ centre, at, pins, onPin, chosen, name, foot = 0, fit, onMove, label }: MapProps) {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const quiet = useRef(false); // true while the map moves by itself, so the middle isn't taken for a chosen place
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [moving, setMoving] = useState(false);
  const [near, setNear] = useState(false);
  const [rest, setRest] = useState<LngLat>(); // where the map last came to rest

  const settled = useEffectEvent((m: Engine) => {
    if (quiet.current || !onMove) return;
    const { lng, lat } = m.getCenter();
    const here: LngLat = [+lng.toFixed(5), +lat.toFixed(5)];
    if (at && km(here, at) < SAME) return;
    onMove(m.getZoom() < EXACT ? null : here);
  });
  const fly = (m: Engine, to: LngLat) => {
    quiet.current = true; m.stop(); quiet.current = false;
    m.flyTo({ center: to, zoom: Math.max(m.getZoom(), CLOSE), pitch: 48, curve: 1.4, duration: 1100 });
  };
  const start = useEffectEvent((el: HTMLDivElement) => new Engine({
    container: el, style: 'https://tiles.openfreemap.org/styles/liberty',
    center: at ?? centre, zoom: at ? CLOSE - 0.6 : 10, pitch: at ? 48 : 0, minZoom: 9, maxZoom: 19,
    maxBounds: [[centre[0] - 0.6, centre[1] - 0.6], [centre[0] + 0.6, centre[1] + 0.6]],
    // Zooming keeps the middle still, so it never slides the pin off its place.
    interactive: !!onMove, scrollZoom: { around: 'center' }, touchZoomRotate: { around: 'center' }, dragRotate: false, touchPitch: false,
    attributionControl: false, locale: { 'Map.Title': label },
  }));
  const opened = useEffectEvent((m: Engine) => { if (!at) m.easeTo({ zoom: 11.6, duration: 1400 }); });

  useEffect(() => {
    let m: Engine;
    try { m = start(box.current!); } catch { queueMicrotask(() => setFailed(true)); return; } // no WebGL on this phone
    engine.current = m;
    let styled = false;
    m.touchZoomRotate.disableRotation();
    m.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    m.on('style.load', () => { styled = true; m.setPaintProperty('background', 'background-color', '#fbf3ea'); });
    m.on('error', () => { if (!styled) setFailed(true); }); // later errors are single missing tiles
    m.on('load', () => {
      if (!m.dragPan.isEnabled()) box.current?.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'); // small still maps show the credits behind the "i"
      setRest(m.getCenter().toArray()); setReady(true); opened(m);
    });
    m.on('movestart', () => setMoving(true));
    m.on('move', () => setNear(m.getZoom() >= EXACT));
    m.on('moveend', () => { setMoving(false); setRest(m.getCenter().toArray()); settled(m); });
    m.on('click', e => {
      if (!m.dragPan.isEnabled() || !styled) return; // nothing to aim at yet
      const { x, y } = e.point;
      // A tap on a named place lands on the place itself.
      const named = m.queryRenderedFeatures([[x - 16, y - 16], [x + 16, y + 16]]).find(f => f.layer.id.startsWith('poi') && f.geometry.type === 'Point');
      fly(m, named?.geometry.type === 'Point' ? named.geometry.coordinates as LngLat : [e.lngLat.lng, e.lngLat.lat]);
    });
    return () => { engine.current = null; m.remove(); };
  }, []);

  const [lng, lat] = at ?? [];
  useEffect(() => {
    const m = engine.current;
    if (!m || lng === undefined || lat === undefined) return;
    const c = m.getCenter();
    if (m.isMoving() || km([c.lng, c.lat], [lng, lat]) >= SAME) fly(m, [lng, lat]);
  }, [lng, lat]);

  const dots = useRef(new Map<string, HTMLElement>());
  const tapped = useEffectEvent((id: string) => onPin?.(id));
  const shown = JSON.stringify(pins ?? []);
  useEffect(() => {
    const m = engine.current;
    if (!m || !ready) return;
    const marks = (JSON.parse(shown) as NonNullable<MapProps['pins']>).map((p, i) => {
      const el = document.createElement('div');
      el.className = 'group cursor-pointer p-1.5';
      el.innerHTML = '<span class="pop block size-7 rounded-full rounded-br-none border-2 border-surface bg-teal shadow-[0_2px_6px_oklch(23%_0.03_190/0.35)] transition-[background-color,scale] duration-(--dur-short) group-hover:bg-teal-700 group-data-on:scale-0" style="rotate:45deg"><span class="m-auto mt-[7px] block size-2.5 rounded-full bg-surface"></span></span>';
      (el.firstChild as HTMLElement).style.animationDelay = `${300 + Math.min(i, 10) * 50}ms`;
      el.title = p.name;
      el.addEventListener('click', e => { e.stopPropagation(); tapped(p.id); });
      const mark = new Marker({ element: el, anchor: 'bottom' }).setLngLat(p.at).addTo(m);
      el.setAttribute('aria-hidden', 'true'); // the same places are cards over the map
      dots.current.set(p.id, el);
      return mark;
    });
    const all = dots.current;
    return () => { marks.forEach(k => k.remove()); all.clear(); };
  }, [shown, ready]);
  // Only the look changes, so choosing a place doesn't make every pin land again.
  useEffect(() => { dots.current.forEach((el, id) => el.toggleAttribute('data-on', id === chosen)); }, [chosen, shown, ready]);

  const showAll = useEffectEvent((m: Engine) => {
    if (!pins?.length) return;
    const closest = pins.slice(0, 10), xs = closest.map(p => p.at[0]), ys = closest.map(p => p.at[1]); // a few far ones would zoom out too much
    quiet.current = true; m.stop();
    m.once('moveend', () => { quiet.current = false; });
    m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { top: 96, bottom: 28 + foot, left: 36, right: 64 }, maxZoom: EXACT - 0.2, pitch: 0, duration: 1200 });
  });
  useEffect(() => { if (fit && ready && engine.current) showAll(engine.current); }, [fit, ready]);

  if (failed) return <MapFailed />;
  const pinned = near || !!at;
  const landed = !moving && !!at && !!rest && km(rest, at) < SAME; // not in the moment between choosing a place and taking off
  return (
    <div className="absolute inset-0 isolate overflow-clip rounded-[inherit] bg-paper-2 [&_.maplibregl-ctrl-bottom-left]:bottom-(--foot)!" style={{ '--foot': `${foot}px` } as React.CSSProperties}>
      {/* The engine adds its own classes to the inner box, so its className must never change. */}
      <div className={`size-full transition-opacity duration-(--dur-long) ${ready ? '' : 'opacity-0'}`}><div ref={box} className="size-full" /></div>
      {pinned && (
        <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 z-10">
          {landed && <span key={at.join()} className="absolute -top-5 -left-5 size-10 animate-[ripple_900ms_var(--ease-out)_both] rounded-full border-2 border-marigold" />}
          {landed && name && <span key={name} className="absolute bottom-15 left-0 w-max max-w-60 -translate-x-1/2"><span className="pop block truncate rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-accent-ink">{name}</span></span>}
          <span className={`absolute -top-1 -left-2 h-2 w-4 rounded-full bg-ink/35 blur-[2px] transition-[scale,opacity] duration-(--dur-short) ${moving ? 'scale-60 opacity-50' : ''}`} />
          <svg viewBox="0 0 40 50" className={`absolute -top-[50px] -left-5 h-[50px] w-10 drop-shadow-md ${moving ? '-translate-y-4 transition-transform duration-(--dur-short) ease-out' : 'transition-transform duration-600 ease-spring'}`}>
            <path d="M20 49S3 32 3 19.5a17 17 0 0 1 34 0C37 32 20 49 20 49z" className="fill-marigold stroke-surface" strokeWidth="2.5" />
            <circle cx="20" cy="19.5" r="6.5" className="fill-surface" />
          </svg>
        </div>
      )}
      {onMove && (
        <div className="absolute right-3 bottom-[calc(0.75rem+var(--foot))] z-10 grid overflow-hidden rounded-2xl bg-surface shadow-tile">
          <button type="button" aria-label="Zoom in" className="grid size-11 place-items-center text-ink hover:bg-paper-2 focus-visible:-outline-offset-2" onClick={() => engine.current?.zoomIn()}><Icon name="plus" /></button>
          <button type="button" aria-label="Zoom out" className="grid size-11 place-items-center border-t border-rule text-ink hover:bg-paper-2 focus-visible:-outline-offset-2" onClick={() => engine.current?.zoomOut()}><Icon name="minus" /></button>
        </div>
      )}
    </div>
  );
}
