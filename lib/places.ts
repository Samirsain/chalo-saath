// Finding places on the map. Our own database knows cafes, restaurants, parks, forts, temples, hotels and more (migration 0017, filled by scripts/places.mjs).
// Roads and colonies it doesn't know come from Photon (photon.komoot.io), a free OpenStreetMap search without a key. It gets the words typed or the pin's position, never who is asking.
import type { CityKey, LngLat, Spot } from './data';
import { km } from './rules';
import { supabase } from './supabase';

export const CITY_AT: Record<CityKey, LngLat> = { jaipur: [75.818, 26.905], hanumangarh: [74.312, 29.594], jodhpur: [73.024, 26.291], udaipur: [73.69, 24.58], chandigarh: [76.78, 30.735] };
/** How far from the centre of the city an outing can be. Migration 0015 checks the same. */
export const CITY_KM = 35;
export const inCity = (city: CityKey, at: LngLat) => km(CITY_AT[city], at) <= CITY_KM;
/** The city a position belongs to, if we are there. */
export const cityAt = (at: LngLat) => (Object.keys(CITY_AT) as CityKey[]).find(k => inCity(k, at));

/** Where the phone is, or an error whose message is written for the person. `exact` waits for GPS; a city doesn't need it. */
export const myPosition = (exact: boolean) => new Promise<LngLat>((done, fail) => {
  if (!navigator.geolocation) return fail(new Error('This phone can’t share its location here.'));
  navigator.geolocation.getCurrentPosition(
    p => done([+p.coords.longitude.toFixed(5), +p.coords.latitude.toFixed(5)]),
    e => fail(new Error(e.code === e.PERMISSION_DENIED ? 'Location is switched off for this app. You can allow it in your phone’s settings.' : 'We couldn’t find your location.')),
    { enableHighAccuracy: exact, timeout: 10e3, maximumAge: exact ? 0 : 6e5 },
  );
});

type Feature = { geometry: { coordinates: LngLat }; properties: Record<string, string | undefined> & { osm_key: string; osm_value: string } };
const LODGING = /^(hotel|motel|hostel|guest_house|apartments?|chalet|residential|house|dormitory|love_hotel)$/;
const isPublic = (f: Feature) => !!f.properties.name && !LODGING.test(f.properties.osm_value);

function areaOf({ properties: p }: Feature): string {
  const parts = [p.street, p.locality, p.district, p.city, p.county].flatMap(s => (s ? [s.replace(/ (Municipal Corporation|Tehsil)$/, '').trim()] : []));
  return [...new Set(parts)].filter(s => s !== p.name).slice(0, 2).join(', ');
}

async function ask(path: string, params: Record<string, string>, signal: AbortSignal): Promise<Feature[]> {
  const res = await fetch(`https://photon.komoot.io/${path}?${new URLSearchParams({ lang: 'en', ...params })}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) });
  if (!res.ok) throw new Error(`Place search answered ${res.status}`);
  return ((await res.json()) as { features: Feature[] }).features;
}

/** Places in our database, best match first; with no words, the ones closest to `near`. */
async function known(q: string, city: CityKey, near: LngLat, n: number, signal: AbortSignal): Promise<(Spot & { km: number })[]> {
  const { data, error } = await supabase.rpc('search_places', { q, in_city: city, near_lng: near[0], near_lat: near[1], n }).abortSignal(signal);
  if (error) throw new Error(`Place search: ${error.message}`);
  return (data as { name: string; kind: string; area: string; lng: number; lat: number; km: number }[]).map(r => ({ name: r.name, kind: r.kind, area: r.area, at: [r.lng, r.lat], km: r.km }));
}

/** Everything in the city that fits the words: a name, part of one, a likely spelling mistake, or a kind of place such as "park" or "mandir". Nearer to `near` comes first. */
export async function searchPlaces(q: string, city: CityKey, near: LngLat, signal: AbortSignal, n = 8): Promise<Spot[]> {
  const ours = await known(q, city, near, n, signal).catch(() => null);
  if (ours && ours.length >= 3) return ours;
  const more = await onTheMap(q, city, signal).catch(() => null);
  if (!ours && !more) throw new Error('No place search answered');
  return [...(ours ?? []), ...(more ?? []).filter(m => !ours?.some(o => km(o.at, m.at) < 0.15))].slice(0, n);
}

async function onTheMap(q: string, city: CityKey, signal: AbortSignal): Promise<Spot[]> {
  const [lng, lat] = CITY_AT[city];
  const found = await ask('api', { q, lat: String(lat), lon: String(lng), limit: '15', bbox: [lng - 0.36, lat - 0.32, lng + 0.36, lat + 0.32].join() }, signal);
  const out: Spot[] = [];
  for (const f of found.filter(isPublic)) {
    const spot = { name: f.properties.name!, area: areaOf(f), at: f.geometry.coordinates };
    if (inCity(city, spot.at) && !out.some(o => o.name === spot.name && km(o.at, spot.at) < 0.5)) out.push(spot);
  }
  return out.slice(0, 6);
}

/** What is at a pin: a public place within 60 metres, or the nearest road. Empty when nothing is known, so the customer names it. */
export async function nameAt(at: LngLat, city: CityKey, signal: AbortSignal): Promise<{ name: string; area: string }> {
  const [closest] = (await known('', city, at, 8, signal).catch(() => [])).filter(p => p.kind !== 'Hotel');
  if (closest && closest.km < 0.4) return { name: closest.km < 0.06 ? closest.name : `Near ${closest.name}`, area: closest.area };
  const near = (await ask('reverse', { lon: String(at[0]), lat: String(at[1]), limit: '10', radius: '1.5' }, signal)).filter(isPublic);
  const here = near.find(f => f.properties.osm_key !== 'highway' && km(f.geometry.coordinates, at) < 0.06);
  if (here) return { name: here.properties.name!, area: areaOf(here) };
  const by = near.find(f => f.properties.osm_key === 'highway' && km(f.geometry.coordinates, at) < 0.4) ?? near.find(f => km(f.geometry.coordinates, at) < 0.4);
  return by ? { name: `Near ${by.properties.name}`, area: areaOf(by) } : { name: '', area: near[0]?.properties.city?.replace(/ Municipal Corporation$/, '') ?? '' };
}
