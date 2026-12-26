// Finding places on the map: OpenStreetMap search through Photon (photon.komoot.io), which needs no key.
// Only the words typed or the pin's position are sent, never who is asking.
// ponytail: Photon's free server is fair-use; move to Ola Maps or Google Places (both need a key) if searches turn slow or get refused.
import type { CityKey, LngLat, Spot } from './data';
import { km } from './rules';

export const CITY_AT: Record<CityKey, LngLat> = { jaipur: [75.818, 26.905], hanumangarh: [74.312, 29.594], jodhpur: [73.024, 26.291], udaipur: [73.69, 24.58], chandigarh: [76.78, 30.735] };
/** How far from the centre of the city an outing can be. Migration 0015 checks the same. */
export const CITY_KM = 35;
export const inCity = (city: CityKey, at: LngLat) => km(CITY_AT[city], at) <= CITY_KM;

type Feature = { geometry: { coordinates: LngLat }; properties: Record<string, string | undefined> & { osm_key: string; osm_value: string } };
const LODGING = /^(hotel|motel|hostel|guest_house|apartments?|chalet|residential|house|dormitory|love_hotel)$/;
const isPublic = (f: Feature) => !!f.properties.name && !LODGING.test(f.properties.osm_value);

function areaOf({ properties: p }: Feature): string {
  const parts = [p.street, p.locality, p.district, p.city, p.county].flatMap(s => (s ? [s.replace(/ (Municipal Corporation|Tehsil)$/, '').trim()] : []));
  return [...new Set(parts)].filter(s => s !== p.name).slice(0, 2).join(', ');
}

async function ask(path: string, params: Record<string, string>, signal: AbortSignal): Promise<Feature[]> {
  const res = await fetch(`https://photon.komoot.io/${path}?${new URLSearchParams({ lang: 'en', ...params })}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!res.ok) throw new Error(`Place search answered ${res.status}`);
  return ((await res.json()) as { features: Feature[] }).features;
}

/** Public places in the city that match the words, best first. Hotels and homes are left out. */
export async function searchPlaces(q: string, city: CityKey, signal: AbortSignal): Promise<Spot[]> {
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
export async function nameAt(at: LngLat, signal: AbortSignal): Promise<{ name: string; area: string }> {
  const near = (await ask('reverse', { lon: String(at[0]), lat: String(at[1]), limit: '10', radius: '1.5' }, signal)).filter(isPublic);
  const here = near.find(f => f.properties.osm_key !== 'highway' && km(f.geometry.coordinates, at) < 0.06);
  if (here) return { name: here.properties.name!, area: areaOf(here) };
  const by = near.find(f => f.properties.osm_key === 'highway' && km(f.geometry.coordinates, at) < 0.4) ?? near.find(f => km(f.geometry.coordinates, at) < 0.4);
  return by ? { name: `Near ${by.properties.name}`, area: areaOf(by) } : { name: '', area: near[0]?.properties.city?.replace(/ Municipal Corporation$/, '') ?? '' };
}
