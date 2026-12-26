'use client';
// The live app: loads the signed-in person's data from Supabase into the store, and sends their changes back.
// Screens keep writing through update(); push() turns each change into the matching insert or update.
// Row Level Security, column grants and triggers (supabase/migrations) decide what each person may read and change.
import type { RealtimeChannel } from '@supabase/supabase-js';
import { register, type Booking, type CityKey, type Customer, type Message, type State } from './data';
import { COMPANION_COLS, toCompanion } from './directory';
import { loadMine } from './media';
import { setLocal, snapshot, update } from './store';
import { supabase, type Role } from './supabase';

type Row = Record<string, unknown>;
const BOOKING_COLS = 'id, customer_id, companion_id, activity, venue_id, place_name, place_area, place_lng, place_lat, place_note, start_at, hours, rate, status, refund, rated_by_customer, rated_by_companion, risk, hold_reason, created_at';
export const CUSTOMER_COLS = 'id, first_name, city, verified, rating, outings, bio, photo_url, created_at';
const ms = (t: unknown) => Date.parse(String(t));
const opt = <T,>(v: unknown) => (v ?? undefined) as T | undefined;

const toBooking = (r: Row, code = ''): Booking => ({
  id: r.id as string, customerId: r.customer_id as string, companionId: r.companion_id as string, activity: r.activity as Booking['activity'],
  venueId: opt(r.venue_id), note: opt(r.place_note),
  place: r.place_name == null ? undefined : { name: r.place_name as string, area: (r.place_area as string) ?? '', at: [Number(r.place_lng), Number(r.place_lat)] },
  startAt: ms(r.start_at), hours: r.hours as number, rate: r.rate as number, status: r.status as Booking['status'],
  startCode: code, createdAt: ms(r.created_at), refund: opt(r.refund), ratedByCustomer: opt(r.rated_by_customer),
  ratedByCompanion: opt(r.rated_by_companion), risk: opt(r.risk), holdReason: opt(r.hold_reason),
});
const toMessage = (r: Row): Message => ({ id: r.id as string, bookingId: r.booking_id as string, from: r.sender as Message['from'], body: r.body as string, at: ms(r.created_at), flagged: opt(r.flagged) });
const toCustomer = (r: Row): Customer => ({
  id: r.id as string, name: String(r.first_name ?? ''), outings: (r.outings as number) ?? 0, rating: r.rating == null ? null : Number(r.rating),
  verified: r.verified ? 'ID + selfie' : 'Pending', joinedDaysAgo: Math.max(0, Math.floor((Date.now() - ms(r.created_at)) / 864e5)), photo: opt(r.photo_url),
});

let channel: RealtimeChannel | null = null;
// Supabase repeats SIGNED_IN when a tab regains focus; load once per person, one load at a time.
let liveUser: string | null = null;
let queue: Promise<unknown> = Promise.resolve();
let epoch = 0; // goes up on sign-out, so a load that was still running can't sign the person back in
const GUEST: Partial<State> = { live: false, signedIn: false, verified: false, loadError: false, photo: undefined, bio: undefined, city: undefined, media: [], companionLive: false, emergency: null, me: { customer: '', companion: '' }, bookings: [], messages: [], reports: [], sos: [], questions: {}, answers: {}, inbox: [], blocked: [] };

/** Signed out: no bookings, no chat. */
export function goGuest() {
  epoch++;
  void channel?.unsubscribe(); channel = null; liveUser = null;
  setLocal({ ...GUEST, ready: true, needsAccount: false });
}

/** Signed in: load the account and its bookings, then listen for changes. With no account row yet, the store says needsAccount. Force it after the account itself changed. */
export function goLive(force = false): Promise<void> {
  const run = queue.then(() => load(force));
  queue = run.catch(() => {});
  return run;
}

async function load(force: boolean): Promise<void> {
  const mine = epoch;
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  const uid = session?.user.id;
  if (uid && !force && liveUser === uid) return;
  // A failed read is never "no account": that would ask an existing person to sign up again.
  const stop = () => { if (mine === epoch && !snapshot().live) setLocal({ loadError: true }); };
  if (!uid) { if (sessionError) stop(); else goGuest(); return; }
  setLocal({ loadError: false });
  const [cu, co, em] = await Promise.all([
    supabase.from('customers').select(CUSTOMER_COLS).eq('user_id', uid).maybeSingle(),
    supabase.from('companions').select(COMPANION_COLS).eq('user_id', uid).maybeSingle(),
    supabase.from('emergency_contacts').select('name, phone').maybeSingle(),
  ]);
  if (cu.error || co.error) return stop();
  if (mine !== epoch) return;
  if (!cu.data && !co.data) { liveUser = null; setLocal({ ...GUEST, ready: true, needsAccount: true }); return; } // mid sign-up: no account row yet
  const [bs, us, cs, bl] = await Promise.all([
    supabase.from('bookings').select(BOOKING_COLS).order('start_at'),
    supabase.from('customers').select(CUSTOMER_COLS),
    supabase.from('companions').select(COMPANION_COLS),
    supabase.from('blocks').select('booking_id'),
  ]);
  if (bs.error || us.error || cs.error) return stop();
  const rows = (bs.data ?? []) as Row[], me = cu.data as Row | null, comp = co.data as Row | null;
  const { data: msgs } = rows.length ? await supabase.from('messages').select('*').in('booking_id', rows.map(r => r.id as string)).order('created_at') : { data: [] };
  // Only the customer can read a booking's start code; they show it to the companion at the venue.
  const codes = await Promise.all(rows.map(r => (me && r.customer_id === me.id && r.status === 'accepted' ? supabase.rpc('my_start_code', { b: r.id }).then(x => (x.data as string) ?? '') : '')));
  if (mine !== epoch) return;
  register([...((cs.data ?? []) as Row[]), ...(comp ? [comp] : [])].map(toCompanion), ((us.data ?? []) as Row[]).map(toCustomer));
  setLocal({
    live: true, signedIn: true, ready: true, needsAccount: false, loadError: false, companionLive: !!comp?.live,
    verified: true, // ponytail: ID and selfie checks aren't built yet, so any account may book; gate on customers.verified once KYC ships
    me: { customer: (me?.id as string) ?? '', companion: (comp?.id as string) ?? '' },
    photo: opt(me?.photo_url), bio: (me?.bio as string) ?? '', city: opt<State['city']>(me?.city), emergency: em.data ?? null,
    ...(comp ? { profile: { bio: (comp.bio as string) ?? '', rates: (comp.activities as State['profile']['rates']) ?? {}, availability: (comp.availability as State['profile']['availability'])?.length ? comp.availability as State['profile']['availability'] : Array(7).fill(null), languages: (comp.languages as string[]) ?? [], minOutings: (comp.min_outings as number) ?? 0, online: comp.online !== false, venues: opt(comp.venue_ids) } } : {}),
    bookings: rows.map((r, i) => toBooking(r, codes[i])), messages: ((msgs ?? []) as Row[]).map(toMessage),
    reports: [], sos: [], blocked: ((bl.data ?? []) as Row[]).map(r => r.booking_id as string), syncError: undefined,
  });
  liveUser = uid;
  listen();
  await Promise.all([loadQuestions(), loadMine()]);
}

/** A customer's questions with any replies, and the questions a companion has received. */
async function loadQuestions() {
  const { me } = snapshot();
  const [{ data: asked }, { data: got }] = await Promise.all([
    me.customer ? supabase.from('questions').select('companion_id, body, reply').eq('customer_id', me.customer).order('created_at') : Promise.resolve({ data: [] }),
    me.companion ? supabase.from('questions').select('id, customer_id, body, reply').eq('companion_id', me.companion).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const questions: State['questions'] = {}, answers: NonNullable<State['answers']> = {};
  for (const q of (asked ?? []) as Row[]) {
    (questions[q.companion_id as string] ??= []).push(q.body as string);
    (answers[q.companion_id as string] ??= []).push((q.reply as string) ?? null);
  }
  setLocal({ questions, answers, inbox: ((got ?? []) as Row[]).map(q => ({ id: q.id as string, customerId: q.customer_id as string, body: q.body as string, reply: (q.reply as string) ?? null })) });
}

/** A companion answers a question; checked by the same filter as chat before this is called. */
export async function replyTo(id: string, reply: string) {
  const { error } = await supabase.from('questions').update({ reply }).eq('id', id);
  if (error) return setLocal({ syncError: 'Couldn’t send your reply. Try again.' });
  setLocal({ inbox: (snapshot().inbox ?? []).map(q => (q.id === id ? { ...q, reply } : q)) });
}

function listen() {
  void channel?.unsubscribe();
  channel = supabase.channel('live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, async p => {
      const r = p.new as Row;
      if (!r?.id) return;
      const s = snapshot();
      // A new request names a customer this companion hasn't seen yet.
      if (!s.bookings.some(b => b.customerId === r.customer_id)) {
        const { data } = await supabase.from('customers').select(CUSTOMER_COLS).eq('id', r.customer_id as string).maybeSingle();
        if (data) register([], [toCustomer(data)]);
      }
      const code = s.me.customer === r.customer_id && r.status === 'accepted'
        ? ((await supabase.rpc('my_start_code', { b: r.id })).data as string) ?? ''
        : s.bookings.find(b => b.id === r.id)?.startCode ?? '';
      const b = toBooking(r, code);
      const cur = snapshot().bookings;
      setLocal({ bookings: cur.some(x => x.id === b.id) ? cur.map(x => (x.id === b.id ? b : x)) : [b, ...cur] });
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => {
      const m = toMessage(p.new as Row);
      const cur = snapshot().messages;
      if (cur.some(x => x.id === m.id)) return;
      // Our own message comes back with the database's id: swap out the local copy.
      const local = cur.findIndex(x => x.id.startsWith('m-') && x.bookingId === m.bookingId && x.from === m.from && x.body === m.body);
      setLocal({ messages: local < 0 ? [...cur, m] : cur.map((x, i) => (i === local ? m : x)) });
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'questions' }, () => void loadQuestions())
    .subscribe();
}

type Fail = { message: string; code?: string } | null;

/** Turn one store change into database writes. Anything refused is put back as it was and explained in the header. Resolves to false if something wasn't saved. */
export async function push(prev: State, next: State): Promise<boolean> {
  let saved = true;
  const check = (what: string, e: Fail, undo?: () => void) => {
    if (!e) return;
    saved = false;
    undo?.();
    // P0001: our own rule in the database refused it, and its message is written for the person.
    setLocal({ syncError: e.code === 'P0001' ? e.message : `Couldn’t save ${what}. Check your connection and try again.` });
  };
  const before = new Map(prev.bookings.map(b => [b.id, b]));
  for (const b of next.bookings) {
    const old = before.get(b.id);
    if (!old) {
      const { error } = await supabase.from('bookings').insert({ id: b.id, customer_id: b.customerId, companion_id: b.companionId, activity: b.activity, venue_id: b.venueId ?? null, place_name: b.place?.name ?? null, place_area: b.place?.area ?? null, place_lng: b.place?.at[0] ?? null, place_lat: b.place?.at[1] ?? null, place_note: b.note ?? null, start_at: new Date(b.startAt).toISOString(), hours: b.hours, rate: b.rate });
      check('your request', error, () => setLocal({ bookings: snapshot().bookings.filter(x => x.id !== b.id) }));
    } else if (old !== b) {
      const patch: Row = { refund: b.refund ?? null, rated_by_customer: b.ratedByCustomer ?? null, rated_by_companion: b.ratedByCompanion ?? null, hold_reason: b.holdReason ?? null };
      if (b.status !== old.status && b.status !== 'checked_in') patch.status = b.status; // checked_in only via start_outing()
      const { error } = await supabase.from('bookings').update(patch).eq('id', b.id);
      check('that change', error, () => setLocal({ bookings: snapshot().bookings.map(x => (x.id === b.id ? old : x)) }));
    }
  }
  const seen = new Set(prev.messages.map(m => m.id));
  for (const m of next.messages) {
    if (seen.has(m.id) || m.from === 'system' || m.flagged?.startsWith('Blocked')) continue; // notices come from the database; blocked text never leaves the phone
    const { error } = await supabase.from('messages').insert({ booking_id: m.bookingId, sender: m.from, body: m.body, flagged: m.flagged ?? null });
    check('your message', error, () => setLocal({ messages: snapshot().messages.filter(x => x.id !== m.id) }));
  }
  const oldReports = new Set(prev.reports.map(r => r.id));
  for (const r of next.reports.filter(x => !oldReports.has(x.id)))
    check('your report', (await supabase.from('reports').insert({ id: r.id, booking_id: r.bookingId, by_id: r.by, against_id: r.against, category: r.category, detail: r.detail })).error);
  const oldSos = new Map(prev.sos.map(s => [s.id, s]));
  for (const s of next.sos) {
    const old = oldSos.get(s.id);
    if (old === s) continue;
    const { error } = old
      ? await supabase.from('sos_events').update({ timeline: s.timeline, resolved_at: s.resolvedAt ? new Date(s.resolvedAt).toISOString() : null }).eq('id', s.id)
      : await supabase.from('sos_events').insert({ id: s.id, booking_id: s.bookingId, by_id: s.by, timeline: s.timeline });
    check(old ? 'the SOS update' : 'the SOS alert. Call 112 now', error);
  }
  for (const [cid, list] of Object.entries(next.questions)) {
    const old = prev.questions[cid] ?? [];
    for (const body of list.slice(old.length))
      check('your question', (await supabase.from('questions').insert({ companion_id: cid, customer_id: next.me.customer, body })).error, () => setLocal({ questions: { ...snapshot().questions, [cid]: old } }));
  }
  if (next.me.companion && prev.profile !== next.profile) {
    const p = next.profile;
    const { error } = await supabase.from('companions').update({ bio: p.bio, activities: p.rates, availability: p.availability, languages: p.languages, min_outings: p.minOutings, online: p.online, venue_ids: p.venues ?? null })
      .eq('id', next.me.companion);
    check('your profile', error, () => setLocal({ profile: prev.profile }));
  }
  if (next.emergency && prev.emergency !== next.emergency)
    check('your emergency contact', (await supabase.from('emergency_contacts').upsert(next.emergency)).error, () => setLocal({ emergency: prev.emergency }));
  const undoBlocks = () => setLocal({ blocked: prev.blocked });
  for (const id of next.blocked.filter(x => !prev.blocked.includes(x)))
    check('the block', (await supabase.from('blocks').insert({ booking_id: id })).error, undoBlocks);
  for (const id of prev.blocked.filter(x => !next.blocked.includes(x)))
    check('that change', (await supabase.from('blocks').delete().eq('booking_id', id)).error, undoBlocks);
  if (saved && snapshot().syncError) setLocal({ syncError: undefined }); // the retry worked, so the old warning is no longer true
  return saved;
}

/** The companion types the customer's code; the database checks it and starts the outing. Null means we couldn't ask. */
export async function startOuting(bookingId: string, code: string): Promise<boolean | null> {
  const { data, error } = await supabase.rpc('start_outing', { b: bookingId, code });
  return error ? null : data === true;
}

/** Changes the customer's city. Saved before the screen changes, because the database decides which companions come back. Returns an error message, or null. */
export async function saveCity(city: CityKey): Promise<string | null> {
  const { live, me } = snapshot();
  if (!live) { void update(() => ({ city })); return null; } // the local design review
  const { data, error } = await supabase.from('customers').update({ city }).eq('id', me.customer).select('id');
  if (error || !data.length) return 'We couldn’t save your city. Check your connection and try again.';
  setLocal({ city });
  return null;
}

/** Adds the other profile to the same login. A new companion profile stays hidden until a person approves it. Returns an error message, or null. */
export async function addProfile(role: Role): Promise<string | null> {
  const { error } = await supabase.rpc(role === 'companion' ? 'apply_as_companion' : 'add_customer_profile');
  if (error) return error.code === 'P0001' ? error.message : 'We couldn’t set that up. Check your connection and try again.';
  await goLive(true);
  return null;
}
