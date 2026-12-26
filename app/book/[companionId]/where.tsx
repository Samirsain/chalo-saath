'use client';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { PlaceMap } from '@/components/place';
import { ACTIVITIES, CITIES, VENUES, type ActivityKey, type Companion, type LngLat, type Spot } from '@/lib/data';
import { fmtHour, km, placeProblem, slotProblem } from '@/lib/rules';
import { CITY_AT, inCity, nameAt, searchPlaces } from '@/lib/places';

const KIND_ICON: Record<string, IconName> = { Market: 'shopping', Mall: 'shopping', Sports: 'sports', Cafe: 'cafe' };
const INDOORS = ['Museum', 'Mall', 'Gym', 'Cafe'];
export const NOTE_MAX = 300;

/** The real places we suggest for this booking: ones that suit the activity first, then other open-air ones. A companion who chose their own list only offers those. */
export function suggestedPlaces(c: Companion, activity: ActivityKey) {
  const score = (kind: string) => (ACTIVITIES[activity].venueKinds.includes(kind) ? 2 : 0) + (INDOORS.includes(kind) ? 0 : 1);
  return VENUES.filter(v => v.at && v.city === c.city && (c.venueIds ? c.venueIds.includes(v.id) : activity !== 'event')).sort((a, b) => score(b.kind) - score(a.kind));
}

type Props = {
  c: Companion; activity: ActivityKey; startAt: number; hours: number;
  spot?: Spot; setSpot: Dispatch<SetStateAction<Spot | undefined>>;
  note: string; setNote: (s: string) => void; noteProblem: string | null;
  tried: boolean;
};

/** Step 2: put the pin on a public place by searching, tapping, moving the map or using your location, then say where exactly to meet. */
export function Where({ c, activity, startAt, hours, spot, setSpot, note, setNote, noteProblem, tried }: Props) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; list: Spot[]; failed?: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const [naming, setNaming] = useState(false);
  const [locating, setLocating] = useState(false);
  const typed = useRef(false); // they wrote the name themselves, so a small nudge of the pin keeps it
  const asking = useRef<AbortController>(undefined);
  const city = CITIES[c.city].name;
  const limited = !!c.venueIds;
  const places = suggestedPlaces(c, activity).map(v => ({ ...v, at: v.at!, closed: slotProblem(startAt, hours, activity === 'event', v.hours) ? `Open ${fmtHour(v.hours[0])} to ${fmtHour(v.hours[1])}` : '' }));
  const words = q.trim();
  const searching = words.length >= 3 && found?.q !== words;
  const ours = words.length >= 2 ? places.filter(p => !p.closed && p.name.toLowerCase().includes(words.toLowerCase())).map(({ id, name, area, at }): Spot => ({ venueId: id, name, area, at })) : [];
  const results = [...ours, ...(found && words.length >= 3 ? found.list.filter(f => !ours.some(o => km(o.at, f.at) < 0.15)) : [])].slice(0, 6);

  useEffect(() => {
    if (words.length < 3) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(words, c.city, stop.signal).then(list => setFound({ q: words, list }), () => { if (!stop.signal.aborted) setFound({ q: words, list: [], failed: true }); });
    }, 350);
    return () => { clearTimeout(t); stop.abort(); };
  }, [words, c.city]);
  useEffect(() => () => asking.current?.abort(), []);

  function choose(s: Spot) {
    asking.current?.abort();
    typed.current = false;
    (document.activeElement as HTMLElement | null)?.blur(); // put the phone's keyboard away, so the flight can be seen
    setNaming(false); setMsg(''); setQ(''); setFound(null); setSpot(s);
  }

  /** The pin now points somewhere new: keep it if it is in the city, and look up what is there. */
  async function moved(at: LngLat | null) {
    asking.current?.abort();
    if (!at) { setNaming(false); return setSpot(undefined); }
    if (!inCity(c.city, at)) { setNaming(false); setSpot(undefined); return setMsg(`That is outside ${city}. Please pick a place in the city.`); }
    setMsg('');
    const keep = typed.current && spot && km(spot.at, at) < 0.3 ? spot.name : '';
    typed.current = !!keep;
    setSpot({ name: keep, area: '', at });
    setNaming(true);
    const ask = asking.current = new AbortController();
    const here = await nameAt(at, ask.signal).catch(() => ({ name: '', area: '' })); // not found or offline: they name it
    if (ask.signal.aborted) return;
    setNaming(false);
    setSpot(s => (s && s.at === at ? { ...s, name: s.name || here.name, area: here.area } : s));
  }

  function locate() {
    if (!navigator.geolocation) return setMsg('This phone can’t share its location here. Search for the place instead.');
    setLocating(true); setMsg('');
    navigator.geolocation.getCurrentPosition(
      p => {
        setLocating(false);
        const at: LngLat = [+p.coords.longitude.toFixed(5), +p.coords.latitude.toFixed(5)];
        if (!inCity(c.city, at)) return setMsg(`You are outside ${city} right now. Search for a place in the city instead.`);
        typed.current = false;
        void moved(at);
      },
      e => { setLocating(false); setMsg(e.code === e.PERMISSION_DENIED ? 'Location is switched off for this app. Allow it in your phone’s settings, or search for the place.' : 'We couldn’t find your location. Search for the place instead.'); },
      { enableHighAccuracy: true, timeout: 10e3 },
    );
  }

  const nameProblem = spot && !spot.venueId && !naming ? placeProblem(spot.name) : null;
  return (
    <>
      <div className="relative -mx-(--gutter) h-[clamp(16rem,42dvh,26rem)] border-y border-rule">
        <PlaceMap centre={CITY_AT[c.city]} at={spot?.at} label={`Map of ${city}. Move it until the pin is on your meeting place.`}
          pins={places.filter(p => !p.closed && p.id !== spot?.venueId).map(({ id, name, at }) => ({ id, name, at }))}
          onPin={id => { const p = places.find(x => x.id === id); if (p) choose({ venueId: p.id, name: p.name, area: p.area, at: p.at }); }}
          onMove={limited ? undefined : at => void moved(at)} />
        {!limited && (
          <div className="absolute inset-x-3 top-3 z-20">
            <div className="flex gap-2">
              <label className="relative flex-1">
                <span className="sr-only">Search for a public place in {city}</span>
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
                <input type="search" enterKeyHint="search" autoComplete="off" className="field min-h-12 pl-10 shadow-tile" placeholder={activity === 'event' ? 'Search the event’s venue' : 'Search park, cafe, market'} value={q}
                  onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && results[0]) { e.preventDefault(); choose(results[0]); } else if (e.key === 'Escape') setQ(''); }} />
              </label>
              <button type="button" onClick={locate} disabled={locating} aria-label="Use my location" className="grid size-12 shrink-0 place-items-center rounded-xl border border-edge bg-surface text-teal-700 shadow-tile hover:bg-paper-2 disabled:opacity-70"><Icon name="locate" className={`size-6 ${locating ? 'animate-pulse' : ''}`} /></button>
            </div>
            {words.length >= 2 && (results.length > 0 || words.length >= 3) && (
              <div className="enter mt-1.5 max-h-[calc(clamp(16rem,42dvh,26rem)-5.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-rule bg-surface shadow-tile">
                <ul>
                  {results.map(r => (
                    <li key={r.at.join()} className="border-b border-rule last:border-0">
                      <button type="button" onClick={() => choose(r)} className="flex min-h-13 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-paper-2 focus-visible:-outline-offset-2">
                        <Icon name="pin" className="size-5 shrink-0 text-teal" />
                        <span className="min-w-0"><span className="block truncate font-semibold text-ink">{r.name}</span>{r.area && <span className="block truncate text-sm text-muted">{r.area}</span>}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p role="status" className={results.length && !searching ? 'sr-only' : 'px-3.5 py-3 text-sm text-ink-2'}>
                  {searching ? 'Searching…' : results.length ? `${results.length} places found` : found?.failed ? 'Search isn’t working right now. Tap the map, or pick a place below.' : 'Nothing found. Move the map to the place and name it yourself.'}
                </p>
              </div>
            )}
          </div>
        )}
        {(spot || !limited) && !words && <p role="status" key={spot ? spot.at.join() : ''} className="enter pointer-events-none absolute bottom-13 left-3 z-10 max-w-[70%] truncate rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-accent-ink">{!spot ? 'Search, or tap the map' : naming && !spot.name ? 'Finding the name…' : spot.name || 'Name this place below'}</p>}
      </div>

      {msg && <p role="alert" className="enter mt-3 text-sm text-error">{msg}</p>}

      {places.length > 0 && (
        <fieldset className="mt-4 min-w-0">
          <legend className="label">{limited ? `${c.name} meets only at these places` : 'Or pick a well-known place'}</legend>
          <div className="-mx-(--gutter) flex gap-2 overflow-x-auto px-(--gutter) pb-1 [scrollbar-width:none]">
            {places.map(p => {
              const on = spot?.venueId === p.id;
              return (
                <button key={p.id} type="button" aria-pressed={on} disabled={!!p.closed} onClick={() => choose({ venueId: p.id, name: p.name, area: p.area, at: p.at })}
                  className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors duration-(--dur-short) focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:bg-paper-2 ${on ? 'border-teal bg-teal-50' : 'border-rule bg-surface enabled:hover:border-edge'}`}>
                  <Icon name={on ? 'check' : KIND_ICON[p.kind] ?? 'pin'} className={`size-5 shrink-0 ${p.closed ? 'text-muted' : 'text-teal'}`} />
                  <span className="text-sm leading-tight"><span className={`block font-semibold ${p.closed ? 'text-muted' : 'text-ink'}`}>{p.name}</span><span className="text-muted">{p.closed || (p.name.includes(p.area) ? p.kind : p.area)}</span></span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {limited && places.length === 0 && <p className="mt-4 rounded-lg bg-paper-2 p-4 text-sm text-ink-2">{c.name} has no meeting place set for now. Ask a question on their profile, or choose another companion.</p>}

      {spot ? (
        <div className="enter mt-5 space-y-4">
          {spot.venueId ? (
            <p className="flex gap-2.5"><Icon name="pin" className="mt-0.5 size-5 shrink-0 text-marigold-ink" /><span><span className="block font-semibold text-ink">{spot.name}</span>{!spot.name.includes(spot.area) && <span className="block text-sm text-muted">{spot.area}</span>}</span></p>
          ) : (
            <div>
              <label className="label" htmlFor="place-name">Name of the place</label>
              <input id="place-name" className="field min-h-12" maxLength={80} autoComplete="off" placeholder={naming ? 'Finding the name…' : 'Example: Central Park, main gate'} value={spot.name}
                aria-invalid={!!nameProblem && (tried || !!spot.name)} aria-describedby="place-help"
                onChange={e => { typed.current = true; const name = e.target.value; setSpot(s => s && { ...s, name }); }} />
              {nameProblem && (tried || spot.name) ? <p id="place-help" role="alert" className="mt-1.5 text-sm text-error">{nameProblem}</p> : <p id="place-help" className="mt-1.5 min-h-5 text-sm text-muted">{spot.area}</p>}
            </div>
          )}
          <div>
            <label className="label" htmlFor="place-note">Where exactly will you meet?</label>
            <textarea id="place-note" className="field min-h-24 py-2.5" maxLength={NOTE_MAX} value={note} onChange={e => setNote(e.target.value)} placeholder="Example: at the main gate, next to the ticket counter. I’ll be in a blue kurta." aria-invalid={!!noteProblem} aria-describedby="note-help" />
            <p id="note-help" className="mt-1 flex justify-between gap-3 text-sm text-muted">{noteProblem ? <span role="alert" className="text-error">{noteProblem}</span> : <span>{c.name} reads this before accepting.</span>}<span className="tabular-nums">{note.length}/{NOTE_MAX}</span></p>
          </div>
        </div>
      ) : null}
    </>
  );
}
