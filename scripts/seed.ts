// Prints SQL that loads the prototype's sample data into Supabase. Safe to run twice: existing rows are skipped.
// Run: npx tsx scripts/seed.ts | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
import { COMPANIONS, CUSTOMERS, ME_CUSTOMER, VENUES, seedState } from '../lib/data';

const text = (v: unknown): string => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const num = (v: number | null | undefined) => (v == null ? 'null' : String(v));
const arr = (v: string[] | undefined) => (v ? `array[${v.map(text).join(',')}]::text[]` : 'null');
const json = (v: unknown) => `${text(JSON.stringify(v))}::jsonb`;
const ts = (ms: number) => `to_timestamp(${ms / 1000})`;
const row = (...cols: string[]) => `(${cols.join(', ')})`;

const s = seedState();
const out: string[] = ['begin;'];

out.push(`insert into public.venues (id, city, name, kind, area, open_hour, close_hour, partner) values\n${VENUES.map(v =>
  row(text(v.id), text(v.city), text(v.name), text(v.kind), text(v.area), num(v.hours[0]), num(v.hours[1]), String(!!v.partner))).join(',\n')}\non conflict (id) do nothing;`);

out.push(`insert into public.companions (id, name, gender, age_range, city, languages, activities, bio, rating, outings, response_mins, cancel_rate, police, tint, availability, reviews) values\n${COMPANIONS.map(c =>
  row(text(c.id), text(c.name), text(c.gender), text(c.ageRange), text(c.city), arr(c.languages), json(c.activities), text(c.bio), num(c.rating), num(c.outings), num(c.responseMins), num(c.cancelRate), String(c.police), text(c.tint), json(c.availability), json(c.reviews))).join(',\n')}\non conflict (id) do nothing;`);

out.push(`insert into public.customers (id, name, verified, rating, outings, created_at, emergency_name, emergency_phone) values\n${CUSTOMERS.map(u =>
  row(text(u.id), text(u.name), String(u.verified === 'ID + selfie'), num(u.rating), num(u.outings), ts(Date.now() - u.joinedDaysAgo * 864e5),
    text(u.id === ME_CUSTOMER ? s.emergency?.name : null), text(u.id === ME_CUSTOMER ? s.emergency?.phone : null))).join(',\n')}\non conflict (id) do nothing;`);

out.push(`insert into public.bookings (id, customer_id, companion_id, activity, venue_id, start_at, hours, rate, status, start_code, created_at, refund, rated_by_customer, rated_by_companion, risk, hold_reason) values\n${s.bookings.map(b =>
  row(text(b.id), text(b.customerId), text(b.companionId), text(b.activity), text(b.venueId ?? 'v-central'), ts(b.startAt), num(b.hours), num(b.rate), text(b.status), text(b.startCode), ts(b.createdAt),
    num(b.refund), num(b.ratedByCustomer), num(b.ratedByCompanion), arr(b.risk), text(b.holdReason))).join(',\n')}\non conflict (id) do nothing;`);

for (const m of s.messages) {
  out.push(`insert into public.messages (booking_id, sender, body, created_at, flagged) select ${text(m.bookingId)}, ${text(m.from)}, ${text(m.body)}, ${ts(m.at)}, ${text(m.flagged)}
  where not exists (select 1 from public.messages where booking_id = ${text(m.bookingId)} and body = ${text(m.body)});`);
}

out.push(`insert into public.reports (id, booking_id, by_id, against_id, category, detail, status, created_at) values\n${s.reports.map(r =>
  row(text(r.id), text(r.bookingId), text(r.by), text(r.against), text(r.category), text(r.detail), text(r.status), ts(r.at))).join(',\n')}\non conflict (id) do nothing;`);

out.push(`insert into public.sos_events (id, booking_id, by_id, timeline, created_at, resolved_at) values\n${s.sos.map(e =>
  row(text(e.id), text(e.bookingId), text(e.by), arr(e.timeline), ts(e.at), e.resolvedAt ? ts(e.resolvedAt) : 'null')).join(',\n')}\non conflict (id) do nothing;`);

out.push('commit;');
console.log(out.join('\n\n'));
