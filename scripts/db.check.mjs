// Run: npm run check:db  (needs DATABASE_URL in .env.local; works inside a transaction that is rolled back)
// Checks the live rules as real roles, inside one transaction that is rolled back: nothing is left behind.
import { readFileSync } from 'node:fs';
import pg from 'pg';
const url = readFileSync('.env.local', 'utf8').match(/^DATABASE_URL=(.*)$/m)[1].trim();
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
const as = async (uid, sql, args = []) => {
  try {
    await c.query(`savepoint s; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', true)`);
    const r = await c.query(sql, args); await c.query('reset role; release savepoint s'); return r.rows;
  } catch (e) { await c.query('rollback to savepoint s; reset role'); return { error: e.message }; }
};
// The exact column lists the app asks for, so a missing grant fails here first.
const COMPANION_COLS = readFileSync('lib/directory.ts', 'utf8').match(/COMPANION_COLS = '([^']+)'/)[1];
const CUSTOMER_COLS = readFileSync('lib/live.ts', 'utf8').match(/CUSTOMER_COLS = '([^']+)'/)[1];
const BOOKING_COLS = readFileSync('lib/live.ts', 'utf8').match(/BOOKING_COLS = '([^']+)'/)[1];
const visitor = async sql => {
  try { await c.query('savepoint v; set local role anon'); const r = await c.query(sql); await c.query('reset role; release savepoint v'); return r.rows; }
  catch (e) { await c.query('rollback to savepoint v; reset role'); return { error: e.message }; }
};
const ok = (name, pass, got) => console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : '  got: ' + JSON.stringify(got)}`);
try {
  await c.query(`begin; set local lock_timeout = '5s'`);
  // The newest migrations run here too (they are safe to repeat), so they are tested before anyone applies them.
  for (const f of ['0014_directory_needs_login', '0015_customer_places', '0016_companions_near_you', '0017_place_search']) await c.query(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'));
  await c.query(`insert into auth.users (id, email, aud, role) values ($1, 't1@test.invalid', 'authenticated', 'authenticated'), ($2, 't2@test.invalid', 'authenticated', 'authenticated')`, [U1, U2]);
  await c.query(`insert into customers (id, user_id, name, dob, city) values ('u-test1', $1, 'Test Customer', '1998-04-02', 'jaipur')`, [U1]);
  await c.query(`insert into companions (id, user_id, name, city, live, dob, activities) values ('c-test2', $1, 'Test Companion', 'jaipur', true, '1999-01-15', '{"walk": 400}')`, [U2]);
  const v = (await c.query(`select id from venues where city = 'jaipur' limit 1`)).rows[0].id;

  const TOMORROW = `((current_date + 1)::timestamp + interval '10 hours') at time zone 'Asia/Kolkata'`; // 10am in India
  const ask = (id, cols) => as(U1, `insert into bookings (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate) values ('${id}', 'u-test1', 'c-test2', 'walk', $1, ${cols})`, [v]);

  let r = await as(U1, `insert into bookings (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate) values ('b-test', 'u-test1', 'c-test2', 'walk', $1, ${TOMORROW}, 2, 400)`, [v]);
  ok('customer can request a booking', !r.error, r);
  r = await as(U1, `insert into bookings (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate, status) values ('b-bad', 'u-test1', 'c-test2', 'walk', $1, now(), 1, 400, 'accepted')`, [v]);
  ok('customer cannot create an already-accepted booking', !!r.error, r);
  r = await ask('b-cheap', `${TOMORROW}, 2, 1`);
  ok('customer cannot set their own price', /price/.test(r.error), r);
  r = await ask('b-night', `${TOMORROW} + interval '11 hours', 2, 400`);
  ok('outings cannot run past 10pm', /10pm/.test(r.error), r);
  // Only companions from the customer's own city
  await c.query(`insert into companions (id, name, city, live, activities) values ('c-far', 'Far Away', 'udaipur', true, '{"walk": 400}'), ('c-hid', 'Hidden One', 'jaipur', false, '{"walk": 400}')`);
  await c.query(`insert into media (owner_kind, owner_id, url, kind, status) values ('companion', 'c-far', 'https://x/far.jpg', 'post', 'approved'), ('companion', 'c-test2', 'https://x/near.jpg', 'post', 'approved')`);
  const seen = async uid => (await as(uid, `select ${COMPANION_COLS} from companions where id in ('c-test2', 'c-far', 'c-hid') order by id`));
  const ids = rows => (rows.error ? rows.error : rows.map(x => x.id).join());
  r = await seen(U1);
  ok('customer gets companions from their own city only', ids(r) === 'c-test2', r);
  r = await as(U1, `select distinct city from companions`);
  ok('no other city comes back, even when asked for everyone', r.length === 1 && r[0].city === 'jaipur', r);
  r = await as(U1, `select owner_id from media where owner_id in ('c-far', 'c-test2')`);
  ok('photos from other cities stay hidden too', r.length === 1 && r[0].owner_id === 'c-test2', r);
  r = await as(U2, `select id from companions where live and id <> 'c-test2'`);
  ok('a companion-only login does not get the list', !r.error && r.length === 0, r);
  const far = () => as(U1, `insert into bookings (id, customer_id, companion_id, activity, place_name, place_area, place_lng, place_lat, start_at, hours, rate) values ('b-city', 'u-test1', 'c-far', 'walk', 'Fateh Sagar Lake', '', 73.678, 24.6, ${TOMORROW}, 2, 400)`);
  r = await far();
  ok('a companion in another city cannot be booked', /another city/.test(r.error), r);
  r = await as(U2, `update customers set city = 'udaipur' where id = 'u-test1' returning id`);
  ok('nobody else can change your city', !!r.error || r.length === 0, r);
  r = await as(U1, `update customers set city = 'udaipur' where id = 'u-test1' returning id`);
  ok('customer can change their own city', r.length === 1, r);
  r = await seen(U1);
  ok('after moving: the new city, plus the companion already booked', ids(r) === 'c-far,c-test2', r);
  r = await far();
  ok('and can book in the new city', !r.error, r);
  await c.query(`update customers set city = null where id = 'u-test1'`);
  r = await as(U1, `select id from companions where live and id not in ('c-test2', 'c-far')`);
  ok('without a city nobody new comes back', !r.error && r.length === 0, r);
  await c.query(`update customers set city = 'jaipur' where id = 'u-test1'`);
  // The place search, in a made-up city, so it doesn't matter which places are already loaded
  await c.query(`insert into places (id, city, name, kind, lng, lat, score, also) values ('t1', 'test', 'Emly Cafè', 'Cafe', 75.82, 26.91, 0.9, 'cafe coffee chai tea'), ('t2', 'test', 'Hawa Mahal', 'Monument', 75.8267, 26.9239, 2, 'monument fort kila हवा महल'),
    ('t3', 'test', 'Juneja Palace', 'Hotel', 75.81, 26.9, 0.9, 'hotel resort'), ('t4', 'test', 'Nibs', 'Cafe', 75.9, 26.95, 0.9, 'cafe coffee chai tea')`);
  const names = rows => (rows.error ? rows.error : rows.map(x => x.name).join());
  const look = async (q, lng = 75.818, lat = 26.905) => names(await as(U1, `select name from search_places($1, 'test', $2, $3)`, [q, lng, lat]));
  for (const [q, want] of [['emly cafe', 'Emly Cafè'], ['hawa mehal', 'Hawa Mahal'], ['हवा महल', 'Hawa Mahal'], ['chai', 'Emly Cafè,Nibs'], ['juneja', 'Juneja Palace'], ['100% _x', '']]) { r = await look(q); ok(`place search: "${q}"`, r === want, r); }
  r = await look('', 75.9, 26.95);
  ok('with no words, the closest place comes first', r.startsWith('Nibs'), r);
  r = await visitor(`select * from search_places('cafe', 'test', 75.8, 26.9)`);
  ok('visitors cannot use the place search', !!r.error, r);
  r = await as(U1, `insert into places (id, city, name, kind, lng, lat, score) values ('t9', 'test', 'Mine', 'Cafe', 75, 26, 1)`);
  ok('nobody can add places from the app', !!r.error, r);
  // The customer's own meeting place
  const pin = (id, name, lng, lat, note = null) => as(U1, `insert into bookings (id, customer_id, companion_id, activity, place_name, place_area, place_lng, place_lat, place_note, start_at, hours, rate) values ('${id}', 'u-test1', 'c-test2', 'walk', $1, 'Ram Niwas Garden', $2, $3, $4, ${TOMORROW}, 2, 400)`, [name, lng, lat, note]);
  r = await pin('b-pin', 'Masala Chowk', 75.8195, 26.91, 'Main gate, next to the ticket counter');
  ok('customer can choose their own public place', !r.error, r);
  r = await as(U2, `select ${BOOKING_COLS} from bookings where id = 'b-pin'`);
  ok('companion sees the place and the note', r[0]?.place_name === 'Masala Chowk' && r[0].place_lat === 26.91 && /ticket counter/.test(r[0].place_note), r);
  for (const bad of ['Hotel Rajmahal', 'mera ghar', 'Flat 12, Sunrise', 'OYO 4521']) { r = await pin('b-priv', bad, 75.8195, 26.91); ok(`"${bad}" is refused`, /public places/.test(r.error), r); }
  r = await pin('b-hotel', 'Juneja Palace', 75.8101, 26.9001);
  ok('a hotel is refused even when its name does not say so', /never hotels/.test(r.error), r);
  r = await pin('b-ghar', 'Ghanta Ghar', 75.8195, 26.91);
  ok('"Ghanta Ghar" is allowed', !r.error, r);
  r = await pin('b-far', 'India Gate', 77.2295, 28.6129);
  ok('a place in another city is refused', /city/.test(r.error), r);
  r = await pin('b-nowhere', 'Somewhere', null, null);
  ok('a place without a position is refused', !!r.error, r);
  r = await pin('b-num', 'Masala Chowk', 75.8195, 26.91, 'call me on 98765 43210');
  ok('a phone number in the note is refused', /Phone numbers/.test(r.error), r);
  r = await as(U1, `insert into bookings (id, customer_id, companion_id, activity, start_at, hours, rate) values ('b-none', 'u-test1', 'c-test2', 'walk', ${TOMORROW}, 2, 400)`);
  ok('a booking without any place is refused', !!r.error, r);
  r = await as(U1, `update bookings set place_name = 'Elsewhere' where id = 'b-pin'`);
  ok('the place cannot be changed after sending', !!r.error, r);
  await c.query(`update companions set venue_ids = array[$1] where id = 'c-test2'`, [v]);
  r = await pin('b-lim', 'Masala Chowk', 75.8195, 26.91);
  ok('a companion with their own list only gets those places', /places they chose/.test(r.error), r);
  await c.query(`update companions set venue_ids = null where id = 'c-test2'`);
  r = (await visitor(`select place_name from bookings`));
  ok('a visitor cannot read meeting places', !!r.error, r);
  r = await as(U1, `update bookings set status = 'accepted' where id = 'b-test'`);
  ok('customer cannot accept their own request', !!r.error, r);
  r = await as(U1, `insert into messages (booking_id, sender, body) values ('b-test', 'customer', 'too early')`);
  ok('no chat before the companion accepts', !!r.error, r);
  r = await as(U1, `select body from messages where booking_id = 'b-test'`);
  ok('database wrote the "Request sent" notice', r.length === 1 && /Request sent/.test(r[0].body), r);
  r = await as(U1, `insert into messages (booking_id, sender, body) values ('b-test', 'system', 'fake notice')`);
  ok('nobody can fake a system notice', !!r.error, r);
  r = await as(U1, `select start_code from bookings where id = 'b-test'`);
  ok('start code column is hidden from a plain select', !!r.error, r);
  r = await as(U2, `update bookings set status = 'accepted' where id = 'b-test'`);
  ok('companion can accept', !r.error, r);
  const code = (await as(U1, `select my_start_code('b-test') as c`))[0]?.c;
  ok('customer reads their start code', /^\d{4}$/.test(code ?? ''), code);
  r = await as(U2, `select my_start_code('b-test') as c`);
  ok('companion cannot read the start code', r[0]?.c === null, r);
  r = await as(U2, `update bookings set status = 'checked_in' where id = 'b-test'`);
  ok('starting without the code is refused', !!r.error, r);
  r = await as(U2, `select start_outing('b-test', '0000') as ok`);
  ok('wrong code does not start the outing', r[0]?.ok === false || code === '0000', r);
  r = await as(U1, `select start_outing('b-test', $1) as ok`, [code]);
  ok('the customer cannot start it themselves', r[0]?.ok === false, r);
  r = await as(U2, `select start_outing('b-test', $1) as ok`, [code]);
  ok('companion starts the outing with the right code', r[0]?.ok === true, r);
  r = await as(U2, `insert into messages (booking_id, sender, body) values ('b-test', 'customer', 'pretending')`);
  ok('companion cannot send as the customer', !!r.error, r);
  r = await as(U2, `insert into messages (booking_id, sender, body) values ('b-test', 'companion', 'On my way')`);
  ok('companion can chat during the outing', !r.error, r);
  r = await as(U1, `update bookings set rated_by_customer = 5 where id = 'b-test'`);
  ok('no rating before the outing ends', !!r.error, r);
  await as(U2, `update bookings set status = 'completed' where id = 'b-test'`);
  r = await as(U2, `update bookings set rated_by_customer = 5 where id = 'b-test'`);
  ok('companion cannot rate themselves', !!r.error, r);
  await as(U1, `update bookings set rated_by_customer = 4 where id = 'b-test'`);
  r = (await c.query(`select outings, rating::float, age_range from companions where id = 'c-test2'`)).rows[0];
  ok('rating, outings and age range come from real data', r.outings === 1 && r.rating === 4 && /^\d\d to \d\d$/.test(r.age_range), r);
  r = await as(U1, `select name, dob from companions where id = 'c-test2'`);
  ok('a companion’s full name and date of birth are private', !!r.error, r);
  r = await as(U2, `select dob from customers where id = 'u-test1'`);
  ok('a customer’s date of birth is private', !!r.error, r);
  for (const [what, sql] of [['companions', `select first_name from companions`], ['photos', `select url from media`], ['customers', `select first_name from customers`], ['bookings', `select id from bookings`], ['messages', `select body from messages`]])
    ok(`a visitor without a login cannot read ${what}`, !!(await visitor(sql)).error, await visitor(sql));
  r = await as(U1, `select ${COMPANION_COLS} from companions where id = 'c-test2'`);
  ok('the columns the app reads for companions are allowed', r[0]?.first_name === 'Test', r);
  r = await as(U1, `select ${CUSTOMER_COLS} from customers where user_id = $1`, [U1]);
  ok('the columns the app reads for customers are allowed', r[0]?.first_name === 'Test', r);
  r = await as(U2, `insert into emergency_contacts (name, phone) values ('Asha', '+919800000000') returning name`);
  ok('companion saves an emergency contact', r[0]?.name === 'Asha', r);
  r = await as(U1, `select count(*)::int as n from emergency_contacts`);
  ok('nobody else can read it', r[0]?.n === 0, r);
  r = await as(U2, `insert into blocks (booking_id) values ('b-test')`);
  ok('companion can block a customer', !r.error, r);
  r = await ask('b-again', `${TOMORROW}, 1, 400`);
  ok('a blocked customer cannot book again', /can’t book/.test(r.error), r);
  r = await as(U1, `insert into messages (booking_id, sender, body) values ('b-test', 'customer', 'hello?')`);
  ok('a blocked customer cannot message', !!r.error, r);
  await as(U2, `delete from blocks where booking_id = 'b-test'`);
  r = await ask('b-again', `${TOMORROW}, 1, 400`);
  ok('unblocking lets them book again', !r.error, r);
  r = await as(U1, `select apply_as_companion() as id`);
  ok('a customer can apply to be a companion with the same login', /^c-/.test(r[0]?.id ?? ''), r);
  r = (await c.query(`select live, city from companions where user_id = $1`, [U1])).rows[0];
  ok('the new companion profile starts hidden', r?.live === false && r.city === 'jaipur', r);
  r = await as(U1, `update companions set languages = '{Hindi}', activities = '{"cafe": 300}', bio = 'Hi', bio_pending = true, availability = '[]', min_outings = 0, online = true, venue_ids = null where user_id = $1 returning id`, [U1]);
  ok('a companion can save every field in the editor', r.length === 1, r);
  r = await as(U2, `select add_customer_profile() as id`);
  ok('a companion can start booking with the same login', /^u-/.test(r[0]?.id ?? ''), r);
  r = await as(U2, `select count(*)::int as n from customers where id = 'u-test1'`);
  ok('companion sees the customer who booked them', r[0]?.n === 1, r);
  r = await as(U2, `update companions set live = true where id = 'c-test2'`);
  ok('companion cannot approve themselves', !!r.error, r);
  r = await as(U2, `update companions set bio = 'Hello' where id = 'c-test2'`);
  ok('companion can edit their bio', !r.error, r);
  r = await as(U1, `update customers set verified = true where id = 'u-test1'`);
  ok('customer cannot mark themselves verified', !!r.error, r);
  r = await as(U1, `insert into media (owner_kind, owner_id, url, kind, status) values ('customer', 'u-test1', 'https://x/a.jpg', 'avatar', 'approved')`);
  ok('nobody can post a pre-approved photo', !!r.error, r);
  r = await as(U1, `insert into media (owner_kind, owner_id, url, kind) values ('customer', 'u-test1', 'https://x/a.jpg', 'avatar') returning id`);
  ok('customer adds a profile picture for review', !r.error && r.length === 1, r);
  const mid = r[0]?.id;
  r = await as(U2, `select count(*)::int as n from media where id = $1`, [mid]);
  ok('others cannot see a photo in review', r[0]?.n === 0, r);
  r = await as(U1, `update media set status = 'approved' where id = $1 returning id`, [mid]);
  ok('owner cannot approve their own photo', !!r.error || r.length === 0, r);
  await c.query(`update media set status = 'approved' where id = $1`, [mid]); // as the admin console does
  r = (await c.query(`select photo_url from customers where id = 'u-test1'`)).rows;
  ok('approving a profile picture sets it', r[0]?.photo_url === 'https://x/a.jpg', r);
  r = (await c.query(`select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename in ('bookings','messages')`)).rows;
  ok('realtime is on for bookings and messages', r.length === 2, r);
  r = (await c.query(`select bool_and(has_table_privilege('service_role', 'public.' || tablename, 'select, update')) as ok from pg_tables where schemaname = 'public'`)).rows;
  ok('the admin console (service_role) can read and act on every table', r[0]?.ok === true, r);
  r = await as(U1, `select delete_my_account()`);
  ok('customer can delete their account', !r.error, r);
  r = (await c.query(`select (select count(*)::int from auth.users where id = $1) as login, (select name from customers where id = 'u-test1') as name, (select count(*)::int from bookings where id = 'b-test') as booking`, [U1])).rows[0];
  ok('login gone, name removed, booking kept for safety', r.login === 0 && r.name === 'Deleted user' && r.booking === 1, r);
} finally {
  await c.query('rollback');
  console.log('rolled back: nothing saved');
  await c.end();
}
