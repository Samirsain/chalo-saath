// Run: npm run check:db  (needs DATABASE_URL in .env.local; works inside a transaction that is rolled back)
// Checks the live rules as real roles, inside one transaction that is rolled back: nothing is left behind.
import { readFileSync } from 'node:fs';
import pg from 'pg';
const url = readFileSync('.env.local', 'utf8').match(/^DATABASE_URL=(.*)$/m)[1].trim();
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222';
const as = async (uid, sql, args = []) => {
  await c.query('savepoint s');
  try {
    await c.query(`set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', true)`);
    const r = await c.query(sql, args); await c.query('reset role'); await c.query('release savepoint s'); return r.rows;
  } catch (e) { await c.query('rollback to savepoint s'); await c.query('reset role'); return { error: e.message }; }
};
const ok = (name, pass, got) => console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : '  got: ' + JSON.stringify(got)}`);
try {
  await c.query('begin');
  await c.query(`insert into auth.users (id, email, aud, role) values ($1, 't1@test.invalid', 'authenticated', 'authenticated'), ($2, 't2@test.invalid', 'authenticated', 'authenticated')`, [U1, U2]);
  await c.query(`insert into customers (id, user_id, name) values ('u-test1', $1, 'Test Customer')`, [U1]);
  await c.query(`insert into companions (id, user_id, name, city, live) values ('c-test2', $1, 'Test Companion', 'jaipur', true)`, [U2]);
  const v = (await c.query(`select id from venues where city = 'jaipur' limit 1`)).rows[0].id;

  let r = await as(U1, `insert into bookings (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate) values ('b-test', 'u-test1', 'c-test2', 'walk', $1, now() + interval '1 day', 2, 400)`, [v]);
  ok('customer can request a booking', !r.error, r);
  r = await as(U1, `insert into bookings (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate, status) values ('b-bad', 'u-test1', 'c-test2', 'walk', $1, now(), 1, 400, 'accepted')`, [v]);
  ok('customer cannot create an already-accepted booking', !!r.error, r);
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
