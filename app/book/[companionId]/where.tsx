'use client';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { PlaceMap } from '@/components/place';
import { Rail } from '@/components/rail';
import { ACTIVITIES, CITIES, VENUES, type ActivityKey, type Companion, type LngLat, type Spot } from '@/lib/data';
import { fmtHour, km, placeProblem, slotProblem } from '@/lib/rules';
import { CITY_AT, inCity, myPosition, nameAt, searchPlaces } from '@/lib/places';

const KIND_ICON: Record<string, IconName> = {
  Cafe: 'cafe', Restaurant: 'cafe', 'Sweets and bakery': 'cafe', Bar: 'cafe', Market: 'shopping', Mall: 'shopping', Shop: 'shopping', Sports: 'sports', 'Event venue': 'event',
  Park: 'walk', 'Nature spot': 'walk', Monument: 'star', Museum: 'star', Attraction: 'star',
};
// What people look for on a map: [button, the word we search]
const BROWSE = [['Parks', 'park'], ['Cafes', 'cafe'], ['Restaurants', 'restaurant'], ['Forts and monuments', 'monument'], ['Temples', 'temple'], ['Attractions', 'attraction'], ['Lakes', 'lake'], ['Museums', 'museum'], ['Sweets', 'sweets'], ['Malls', 'mall'], ['Markets', 'market'], ['Cinemas', 'cinema'], ['Sports', 'sports'], ['Libraries', 'library'], ['Event venues', 'wedding'], ['Hotels', 'hotel'], ['Stations', 'station']] as const;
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
  const [browse, setBrowse] = useState(''); // the kind of place being looked at
  const [near, setNear] = useState<{ kind: string; list: Spot[]; failed?: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const [naming, setNaming] = useState(false);
  const [locating, setLocating] = useState(false);
  const typed = useRef(false); // they wrote the name themselves, so a small nudge of the pin keeps it
  const asking = useRef<AbortController>(undefined);
  const city = CITIES[c.city].name;
  const limited = !!c.venueIds;
  const places = suggestedPlaces(c, activity).map(v => ({ ...v, at: v.at!, closed: slotProblem(startAt, hours, activity === 'event', v.hours) ? `Open ${fmtHour(v.hours[0])} to ${fmtHour(v.hours[1])}` : '' }));
  const words = q.trim();
  const searching = words.length >= 2 && found?.q !== words;
  const ours = words.length >= 2 ? places.filter(p => !p.closed && p.name.toLowerCase().includes(words.toLowerCase())).map(({ id, name, area, at }): Spot => ({ venueId: id, name, area, at })) : [];
  const results = [...ours, ...(found && words.length >= 2 ? found.list.filter(f => !ours.some(o => km(o.at, f.at) < 0.15)) : [])].slice(0, 8);
  // Cards over the map and pins on it: the kind of place they are browsing, or our own suggestions. Closed ones go last.
  const cards = browse
    ? (near?.kind === browse ? near.list : []).map(s => ({ id: s.name + s.at, name: s.name, sub: s.area || s.kind, icon: KIND_ICON[s.kind ?? ''] ?? 'pin', closed: false, on: spot?.at === s.at, to: s }))
    : places.map(p => ({ id: p.id, name: p.name, sub: p.closed || (p.name.includes(p.area) ? p.kind : p.area), icon: KIND_ICON[p.kind] ?? 'pin', closed: !!p.closed, on: spot?.venueId === p.id, to: { venueId: p.id, name: p.name, area: p.area, at: p.at } as Spot })).sort((a, b) => +a.closed - +b.closed);
  const chosen = cards.find(p => p.on)?.id;
  const called = !spot ? '' : naming && !spot.name ? 'Finding the name…' : spot.name || 'Name this place below';

  useEffect(() => {
    if (words.length < 2) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(words, c.city, CITY_AT[c.city], stop.signal).then(list => setFound({ q: words, list }), () => { if (!stop.signal.aborted) setFound({ q: words, list: [], failed: true }); });
    }, 220);
    return () => { clearTimeout(t); stop.abort(); };
  }, [words, c.city]);
  useEffect(() => () => asking.current?.abort(), []);

  /** Show every place of one kind: nearest first, all of them pinned on the map. */
  async function look(kind: string) {
    if (kind === browse) return setBrowse(''); // back to our suggestions
    asking.current?.abort();
    const ask = asking.current = new AbortController();
    const from = spot?.at ?? CITY_AT[c.city];
    setBrowse(kind); setNear(null); setMsg(''); setQ(''); setNaming(false); setSpot(undefined);
    const list = await searchPlaces(kind, c.city, from, ask.signal, 20).catch(() => null);
    if (!ask.signal.aborted) setNear({ kind, list: list ?? [], failed: !list });
  }

  function choose(s: Spot) {
    asking.current?.abort();
    typed.current = false;
    const typing = document.activeElement as HTMLElement | null;
    if (typing?.matches('[type=search]')) typing.blur(); // put the phone's keyboard away, so the flight can be seen. A card keeps its focus, for the arrow keys.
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
    const here = await nameAt(at, c.city, ask.signal).catch(() => ({ name: '', area: '' })); // not found or offline: they name it
    if (ask.signal.aborted) return;
    setNaming(false);
    setSpot(s => (s && s.at === at ? { ...s, name: s.name || here.name, area: here.area } : s));
  }

  async function locate() {
    setLocating(true); setMsg('');
    try {
      const at = await myPosition(true);
      if (!inCity(c.city, at)) setMsg(`You are outside ${city} right now. Search for a place in the city instead.`);
      else { typed.current = false; void moved(at); }
    } catch (e) { setMsg(`${(e as Error).message} Search for the place instead.`); }
    setLocating(false);
  }

  const nameProblem = spot && !spot.venueId && !naming ? placeProblem(spot.name, spot.kind) : null;
  return (
    <>
      <div className="relative h-[clamp(21rem,56dvh,31rem)] rounded-card">
        <PlaceMap centre={CITY_AT[c.city]} at={spot?.at} label={`Map of ${city}. Move it until the pin is on your meeting place.`}
          chosen={chosen} name={called} foot={cards.length ? 84 : 0}
          pins={cards.filter(p => !p.closed).map(p => ({ id: p.id, name: p.name, at: p.to.at }))}
          onPin={id => { const p = cards.find(x => x.id === id); if (p) choose(p.to); }}
          fit={browse && near?.kind === browse ? browse : undefined}
          onMove={limited ? undefined : at => void moved(at)} />
        {!limited && (
          <div className="absolute inset-x-3 top-3 z-20">
            <div className="flex gap-2">
              <label className="relative flex-1">
                <span className="sr-only">Search for a public place in {city}</span>
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
                <input type="search" enterKeyHint="search" autoComplete="off" className="field min-h-12 rounded-full border-transparent pl-10 shadow-tile hover:border-transparent" placeholder={activity === 'event' ? 'Search the event’s venue' : 'Search any place'} value={q}
                  onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && results[0]) { e.preventDefault(); choose(results[0]); } else if (e.key === 'Escape') setQ(''); }} />
              </label>
              <button type="button" onClick={locate} disabled={locating} aria-label="Use my location" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-teal-700 shadow-tile hover:bg-paper-2 disabled:opacity-70"><Icon name="locate" className={`size-6 ${locating ? 'animate-pulse' : ''}`} /></button>
            </div>
            {words.length >= 2 && (
              <div className="enter mt-1.5 max-h-80 overflow-y-auto overscroll-contain rounded-2xl bg-surface shadow-float">
                <ul>
                  {results.map(r => (
                    <li key={r.name + r.at} className="border-b border-rule last:border-0">
                      <button type="button" onClick={() => choose(r)} className="flex min-h-13 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-paper-2 focus-visible:-outline-offset-2">
                        <Icon name={KIND_ICON[r.kind ?? ''] ?? 'pin'} className="size-5 shrink-0 text-teal" />
                        <span className="min-w-0"><span className="block truncate font-semibold text-ink">{r.name}</span>{(r.kind || r.area) && <span className="block truncate text-sm text-muted">{[r.kind, r.area].filter(Boolean).join(', ')}</span>}</span>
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
        <p role="status" className="sr-only">{called && `Meeting place: ${called}`}</p>
        {/* Swipe to a place and the map flies there; tap a pin and its card comes to the middle */}
        {cards.length > 0 && (
          <div className="absolute inset-x-0 bottom-3 z-10 overflow-clip px-(--gutter) [overflow-clip-margin:4px]">
            <Rail key={browse} label={limited ? `${c.name} meets only at these places` : browse ? 'Places nearby' : 'Well-known places'} className="gap-2 [--card:min(16.5rem,74vw)]"
              items={cards} value={chosen} onPick={p => choose(p.to)}>
              {(p, on) => (
                <span className={`flex h-18 items-center gap-3 rounded-2xl px-3.5 shadow-tile transition-colors duration-(--dur-short) ${on ? 'bg-deep text-accent-ink' : p.closed ? 'bg-paper-2 text-muted' : 'bg-surface text-ink'}`}>
                  <Icon name={on ? 'check' : p.icon} className={`size-6 shrink-0 ${on ? '' : p.closed ? 'text-muted' : 'text-teal'}`} />
                  <span className="min-w-0 leading-tight"><span className="block truncate font-semibold">{p.name}</span><span className={`block truncate text-sm ${on ? 'text-accent-ink/80' : 'text-muted'}`}>{p.sub}</span></span>
                </span>
              )}
            </Rail>
          </div>
        )}
      </div>

      {!spot && <p className="mt-3 text-sm text-ink-2">{limited ? `${c.name} meets only at these places. Swipe the cards or tap a pin.` : 'Swipe the cards, tap a pin, or search for any public place.'}</p>}
      {msg && <p role="alert" className="enter mt-3 text-sm text-error">{msg}</p>}

      {!limited && (
        <div role="group" aria-label="Browse places by kind" className="-mx-(--gutter) mt-3 flex gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]">
          {BROWSE.map(([label, kind]) => (
            <button key={kind} type="button" aria-pressed={browse === kind} onClick={() => look(kind)}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold ring-1 ring-inset transition-colors duration-(--dur-short) ${browse === kind ? 'bg-deep text-accent-ink ring-deep' : 'bg-surface text-ink ring-transparent hover:bg-paper-2'}`}>{label}</button>
          ))}
        </div>
      )}
      {browse && !cards.length && <p role="status" className="mt-4 text-sm text-ink-2">{near?.kind !== browse ? 'Looking nearby…' : near.failed ? 'Search isn’t working right now. Tap the map instead.' : 'We don’t know any here yet. Tap the map to choose the place yourself.'}</p>}

      {limited && places.length === 0 && <p className="mt-4 rounded-lg bg-paper-2 p-4 text-sm text-ink-2">{c.name} has no meeting place set for now. Ask a question on their profile, or choose another companion.</p>}

      {spot ? (
        <div className="enter card mt-4 space-y-4 p-4">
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
