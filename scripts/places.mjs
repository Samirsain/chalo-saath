// Fills the places table that the map search reads (migration 0017) from free open data: Overture Maps knows the most cafes, shops and
// restaurants, and OpenStreetMap knows exactly where the well-known places are.
// Run: npm run places             reads the data and says what it found
//      npm run places -- --apply  also replaces the places in the database (needs DATABASE_URL in .env.local)
// Run it again every few months for new places, or after adding a city here. Only the parts of the files that cover our cities are read (about 30 MB).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The cities that are open; the same centres as CITY_AT in lib/places.ts, and the same 35 km.
const CITIES = { jaipur: [75.818, 26.905], hanumangarh: [74.312, 29.594] };
const KM = 35;

// [shown kind, how sure the source must be, other words people type, Overture categories]. Homes, offices and services are left out.
const KINDS = [
  ['Cafe', 0.3, 'cafe coffee chai tea', 'cafe coffee_shop non_alcoholic_beverage_venue smoothie_juice_bar'],
  ['Restaurant', 0.3, 'restaurant food khana dhaba dinner lunch', 'restaurant fast_food_restaurant food_court food_truck_stand food_and_drink'],
  ['Sweets and bakery', 0.3, 'sweets mithai bakery cake ice cream dessert', 'casual_eatery'],
  ['Bar', 0.5, 'bar lounge', 'bar lounge brewery'],
  ['Park', 0.2, 'park garden bagh', 'park national_park nature_reserve garden playground recreational_trail_or_path'],
  ['Nature spot', 0.2, 'lake jheel talab river hill nature', 'lake river beach mountain forest'],
  ['Monument', 0.2, 'monument fort kila palace mahal historic', 'historic_site monument fort'],
  ['Temple', 0.3, 'temple mandir', 'hindu_place_of_worship'],
  ['Place of worship', 0.3, 'mosque masjid gurudwara church', 'christian_place_of_worship muslim_place_of_worship place_of_worship buddhist_place_of_worship jewish_place_of_worship'],
  ['Museum', 0.3, 'museum gallery art', 'museum art_gallery cultural_center planetarium sculpture_statue'],
  ['Attraction', 0.3, 'attraction zoo fun ghumna', 'zoo animal_attraction aquarium amusement_park amusement_attraction arcade fairgrounds science_attraction bridge lighthouse skating_rink public_plaza public_fountain'],
  ['Cinema', 0.4, 'cinema movie film theatre', 'movie_theater theatre_venue performing_arts_venue music_venue comedy_club'],
  ['Mall', 0.4, 'mall shopping', 'shopping_mall department_store superstore'],
  ['Market', 0.2, 'market bazaar bazar mandi', 'market farmers_market'],
  ['Sports', 0.4, 'sports gym stadium ground fitness', 'stadium_arena sport_or_fitness_facility gym fitness_studio swimming_pool sport_court golf_course sport_or_recreation_club sports_and_recreation'],
  ['Library', 0.4, 'library books', 'library'],
  ['Event venue', 0.4, 'event wedding marriage garden banquet hall', 'event_venue community_center'],
  ['Station', 0.4, 'railway station bus stand airport', 'train_station public_transit_facility_or_service airport'],
  ['College', 0.7, 'college university', 'college_university'],
  ['Hospital', 0.7, 'hospital', 'hospital'],
  ['Hotel', 0.6, 'hotel resort', 'hotel resort inn'],
  ['Shop', 0.7, 'shop store dukan', 'shopping fashion_and_apparel_store specialty_store books_music_and_video_store flowers_and_gifts_store arts_crafts_and_hobby_store sporting_goods_store food_and_beverage_store toys_and_games_store'],
];
// The same for OpenStreetMap, first match wins: [kind, tag, values].
const OSM = [
  ['Museum', 'tourism', 'museum gallery'], ['Attraction', 'tourism', 'zoo theme_park aquarium viewpoint'], ['Hotel', 'tourism', 'hotel'],
  ['Cafe', 'amenity', 'cafe'], ['Restaurant', 'amenity', 'restaurant fast_food food_court'], ['Sweets and bakery', 'amenity', 'ice_cream'], ['Cinema', 'amenity', 'cinema theatre'],
  ['Library', 'amenity', 'library'], ['Market', 'amenity', 'marketplace'], ['College', 'amenity', 'college university'], ['Hospital', 'amenity', 'hospital'], ['Station', 'amenity', 'bus_station'],
  ['Place of worship', 'amenity', 'place_of_worship'], ['Station', 'railway', 'station'], ['Mall', 'shop', 'mall department_store'], ['Park', 'leisure', 'park garden nature_reserve'],
  ['Sports', 'leisure', 'stadium sports_centre'], ['Attraction', 'leisure', 'water_park'], ['Monument', 'historic', 'fort castle palace monument memorial tomb ruins archaeological_site city_gate building'],
  ['Attraction', 'tourism', 'attraction'], ['Nature spot', 'natural', 'water peak'],
].map(([kind, tag, values]) => [kind, tag, values.split(' ')]);
const ALSO = Object.fromEntries(KINDS.map(([kind, , also]) => [kind, also]));
// There is one of each of these in a city, so a second one with the same name in another spot is a mistake in the data.
const ONE_OFF = ['Monument', 'Museum', 'Attraction', 'Nature spot', 'Mall', 'Cinema', 'Station', 'Sports', 'Market'];
const KIND = new Map(KINDS.flatMap(([kind, sure, also, cats]) => cats.split(' ').map(c => [c, { kind, sure, also }])));
const VENUE = /\b(marriage|banquet|lawns?|vatika|garden|palace|party hall)\b/i;
const PRIVATE = /\b(pg|hostel|home\s?stay|guest\s?house|villa|apartments?|flat|oyo)\b/i;

const OUTINGS = ['Park', 'Museum', 'Cinema', 'Temple', 'Place of worship', 'Attraction', 'Monument'];
const MISFILED = /\b(school|classes|academy|coaching|clinic|laborator\w*|hospital|institute|showroom)\b/i; // a school's playground is not a park

const tidy = s => (s ?? '').replace(/\s+/g, ' ').trim();
const dist = ([x, y], [a, b]) => Math.hypot((y - b) * 111.2, (x - a) * 111.2 * Math.cos(b * Math.PI / 180));

const plain = name => name.toLowerCase().replace(/amber/g, 'amer').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').replace(/\b(jaipur|hanumangarh|rajasthan|india|city|the|palace|museum|mall|cinema)\b/g, ' ').replace(/\s+/g, ' ').trim() || name.toLowerCase();

/** Turn raw records into the rows we keep: public kinds only, sure enough, named, and each place once. OpenStreetMap goes first, so its position wins. */
export function toPlaces(raw, osm = []) {
  const kept = new Map(), one = new Map();
  const first = (city, kind, name, at) => { // false for a one-off place we already have, wherever this copy says it is
    if (!ONE_OFF.includes(kind)) return true;
    const key = `${city} ${plain(name)}`;
    if (one.has(key)) return false;
    one.set(key, at);
    return true;
  };
  for (const e of osm.toSorted((a, b) => !!b.tags.wikidata - !!a.tags.wikidata)) {
    const t = e.tags, [kind] = OSM.find(([, tag, values]) => values.includes(t[tag])) ?? [];
    const name = tidy(t['name:en'] ?? t.name).slice(0, 80), at = [e.lon ?? e.center?.lon, e.lat ?? e.center?.lat].map(n => +n?.toFixed(6));
    if (!kind || name.length < 3 || !at[0] || PRIVATE.test(name) || !first(e.city, kind, name, at)) continue;
    const key = `${e.city} ${name.toLowerCase()}`, twins = kept.get(key) ?? [];
    if (twins.some(p => dist([p.lng, p.lat], at) < 0.25)) continue;
    const temple = kind === 'Place of worship' && t.religion === 'hindu' ? 'Temple' : kind;
    // A place with its own Wikidata page is well known, so it comes before others with a similar name.
    kept.set(key, [...twins, { id: `${e.type[0]}${e.id}`, city: e.city, name, kind: temple, area: tidy(t['addr:street'] ?? t['addr:suburb']).slice(0, 120), lng: at[0], lat: at[1], score: t.wikidata ? 2 : 1, also: tidy([ALSO[temple], t['name:hi'], t.alt_name, t.name !== name && t.name].filter(Boolean).join(' ').toLowerCase()).slice(0, 200) }]);
  }
  // Hundreds of businesses on one exact point means nobody set their position (it is the middle of the city or a postcode), so a pin there would be wrong.
  const point = r => `${r.x.toFixed(4)},${r.y.toFixed(4)}`, crowd = new Map();
  for (const r of raw) crowd.set(point(r), (crowd.get(point(r)) ?? 0) + 1);
  for (const r of raw.toSorted((a, b) => b.conf - a.conf)) {
    if (crowd.get(point(r)) >= 10) continue;
    // Marriage gardens and banquet halls are filed under party planners.
    const k = KIND.get(r.cat) ?? (r.cat === 'event_or_party_service' && VENUE.test(r.name ?? '') ? KIND.get('event_venue') : null);
    const name = tidy(r.name?.split(' | ')[0]).slice(0, 80).trim();
    if (!k || r.conf < k.sure || name.length < 3 || (r.status && r.status !== 'open') || r.tax?.at(-1) === 'internet_cafe' || PRIVATE.test(name) || (OUTINGS.includes(k.kind) && MISFILED.test(name))) continue;
    const key = `${r.city} ${name.toLowerCase()}`, twins = kept.get(key) ?? [];
    if (twins.some(t => dist([t.lng, t.lat], [r.x, r.y]) < 0.25) || !first(r.city, k.kind, name)) continue;
    // "Near Ramleela Ground, Hisariya Market Rd" reads well; plus codes, phone numbers and the city's own name don't.
    const parts = tidy(r.addr?.freeform).split(/\s*,\s*/).filter(p => p.length > 2 && !/\d{6}|\+|^(rajasthan|india|rj|in)$/i.test(p) && p.toLowerCase() !== r.city);
    const area = [...new Set([...parts.slice(0, 2), tidy(r.addr?.locality)])].filter(p => p && p !== name).join(', ').slice(0, 120);
    kept.set(key, [...twins, { id: r.id, city: r.city, name, kind: k.kind, area, lng: r.x, lat: r.y, score: +r.conf.toFixed(3), also: k.also }]);
  }
  return [...kept.values()].flat();
}

/** Replace all places in one go, so a search never finds a half-filled table. */
export async function load(db, rows) {
  await db.query('begin');
  try {
    await db.query('delete from public.places');
    for (let i = 0; i < rows.length; i += 5000)
      await db.query(`insert into public.places (id, city, name, kind, area, lng, lat, score, also) select id, city, name, kind, area, lng, lat, score, also from json_populate_recordset(null::public.places, $1)`, [JSON.stringify(rows.slice(i, i + 5000))]);
    await db.query('commit');
  } catch (e) { await db.query('rollback'); throw e; }
}

/** Read our cities out of the newest release. */
async function download() {
  const { asyncBufferFromUrl, cachedAsyncBuffer, parquetMetadataAsync, parquetReadObjects } = await import('hyparquet');
  const { compressors } = await import('hyparquet-compressors');
  const S3 = 'https://overturemaps-us-west-2.s3.amazonaws.com/';
  const get = async (u, o) => { for (let n = 1; ; n++) try { return await fetch(u, o); } catch (e) { if (n > 5) throw e; await new Promise(r => setTimeout(r, 500 * n)); } };
  const list = async (prefix, more = '') => (await get(`${S3}?list-type=2&prefix=${prefix}${more}`)).text();
  const release = [...(await list('release/', '&delimiter=/')).matchAll(/<Prefix>(release\/\d{4}-[^<]+)<\/Prefix>/g)].map(m => m[1]).sort().at(-1);
  const files = [...(await list(`${release}theme=places/`)).matchAll(/<Key>([^<]+)<\/Key>.*?<Size>(\d+)<\/Size>/gs)];
  console.log(`Reading ${release}: ${files.length} files. This takes a minute or two.`);
  const out = [], queue = [...files];
  await Promise.all(Array.from({ length: 4 }, async () => { // four at a time: more connections get refused
    while (queue.length) {
      const [, key, size] = queue.shift();
      const file = cachedAsyncBuffer(await asyncBufferFromUrl({ url: S3 + key, byteLength: +size, fetch: get }));
      const metadata = await parquetMetadataAsync(file, { initialFetchSize: 1 << 21 });
      let row = 0;
      for (const g of metadata.row_groups) {
        const from = row, stat = n => g.columns.find(c => c.meta_data.path_in_schema.join('.') === n).meta_data.statistics;
        row += Number(g.num_rows);
        for (const [city, [lng, lat]] of Object.entries(CITIES)) {
          if (stat('bbox.xmin').min_value > lng + 0.4 || stat('bbox.xmax').max_value < lng - 0.4 || stat('bbox.ymin').min_value > lat + 0.33 || stat('bbox.ymax').max_value < lat - 0.33) continue;
          for (const r of await parquetReadObjects({ file, metadata, compressors, rowStart: from, rowEnd: row, columns: ['id', 'names', 'bbox', 'confidence', 'operating_status', 'basic_category', 'taxonomy', 'addresses'] })) {
            const x = +((r.bbox.xmin + r.bbox.xmax) / 2).toFixed(6), y = +((r.bbox.ymin + r.bbox.ymax) / 2).toFixed(6);
            if (dist([x, y], [lng, lat]) <= KM) out.push({ id: r.id, city, name: r.names?.primary, x, y, conf: r.confidence ?? 0, status: r.operating_status, cat: r.basic_category, tax: r.taxonomy?.hierarchy, addr: r.addresses?.[0] });
          }
        }
      }
    }
  }));
  return out;
}

/** Named places from OpenStreetMap, which are mapped by hand on the spot. */
export async function openStreetMap() {
  const tags = [...new Set(OSM.map(o => o[1]))].map(tag => [tag, OSM.filter(o => o[1] === tag).flatMap(o => o[2]).join('|')]);
  const all = [];
  for (const [city, [lng, lat]] of Object.entries(CITIES)) {
    const q = `[out:json][timeout:50];(${tags.map(([tag, v]) => `nwr["${tag}"~"^(${v})$"]["name"](around:${KM * 1000},${lat},${lng});`).join('')});out tags center;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'places-import/1.0' }, body: new URLSearchParams({ data: q }) });
    if (!res.ok) throw new Error(`OpenStreetMap answered ${res.status}. Try again in a few minutes.`);
    all.push(...(await res.json()).elements.map(e => ({ ...e, city })));
  }
  return all;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = toPlaces(...await Promise.all([download(), openStreetMap()]));
  for (const city of Object.keys(CITIES)) console.log(city, rows.filter(r => r.city === city).length, 'places');
  if (rows.length < 1000) throw new Error('Far fewer places than expected, so nothing was changed.');
  if (process.argv.includes('--apply')) {
    const { default: pg } = await import('pg');
    const db = new pg.Client({ connectionString: readFileSync('.env.local', 'utf8').match(/^DATABASE_URL=(.*)$/m)[1].trim(), ssl: { rejectUnauthorized: false } });
    await db.connect();
    try { await load(db, rows); console.log('Saved to the database.'); } finally { await db.end(); }
  } else console.log('Nothing saved. Add --apply to save.');
}
