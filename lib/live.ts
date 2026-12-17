'use client';
// The live app: loads the signed-in person's data from Supabase into the store, and sends their changes back.
// Screens keep writing through update(); push() turns each change into the matching insert or update.
// Row Level Security and column grants (migrations 0001, 0006) decide what each person may read and change.
import type { RealtimeChannel } from '@supabase/supabase-js';
import { register, type Booking, type Customer, type Message, type State } from './data';
import { toCompanion } from './directory';
import { loadMine } from './media';
import { setLocal, snapshot } from './store';
import { supabase } from './supabase';

type Row = Record<string, unknown>;
const BOOKING_COLS = 'id, customer_id, companion_id, activity, venue_id, start_at, hours, rate, status, refund, rated_by_customer, rated_by_companion, risk, hold_reason, created_at';
const ms = (t: unknown) => Date.parse(String(t));
const opt = <T,>(v: unknown) => (v ?? undefined) as T | undefined;

const toBooking = (r: Row, code = ''): Booking => ({
  id: r.id as string, customerId: r.customer_id as string, companionId: r.companion_id as string, activity: r.activity as Booking['activity'],
  venueId: r.venue_id as string, startAt: ms(r.start_at), hours: r.hours as number, rate: r.rate as number, status: r.status as Booking['status'],
  startCode: code, createdAt: ms(r.created_at), refund: opt(r.refund), ratedByCustomer: opt(r.rated_by_customer),
  ratedByCompanion: opt(r.rated_by_companion), risk: opt(r.risk), holdReason: opt(r.hold_reason),
});
const toMessage = (r: Row): Message => ({ id: r.id as string, bookingId: r.booking_id as string, from: r.sender as Message['from'], body: r.body as string, at: ms(r.created_at), flagged: opt(r.flagged) });
const toCustomer = (r: Row): Customer => ({
  id: r.id as string, name: String(r.name).split(' ')[0], outings: (r.outings as number) ?? 0, rating: opt<number>(r.rating) ?? null,
  verified: r.verified ? 'ID + selfie' : 'Pending', joinedDaysAgo: Math.max(0, Math.floor((Date.now() - ms(r.created_at)) / 864e5)),
});

let channel: RealtimeChannel | null = null;

/** Signed out: no bookings, no chat. */
export function goGuest() {
  void channel?.unsubscribe(); channel = null;
  setLocal({ live: false, signedIn: false, verified: false, photo: undefined, bio: undefined, media: [], me: { customer: '', companion: '' }, bookings: [], messages: [], reports: [], sos: [], questions: {}, blocked: [] });
}

/** Signed in with an account: load their bookings, chat, questions and blocks, then listen for changes. Returns false when they have no account yet. */
export async function goLive(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { goGuest(); return false; }
  const [{ data: cu }, { data: co }] = await Promise.all([
    supabase.from('customers').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('companions').select('*').eq('user_id', user.id).maybeSingle(),
  ]);
  if (!cu && !co) { goGuest(); return false; } // mid sign-up: no account row yet
  const [{ data: bs }, { data: us }, { data: cs }, { data: bl }] = await Promise.all([
    supabase.from('bookings').select(BOOKING_COLS).order('start_at'),
    supabase.from('customers').select('*'),
    supabase.from('companions').select('*'),
    supabase.from('blocks').select('booking_id'),
  ]);
  const rows = (bs ?? []) as Row[];
  const { data: msgs } = rows.length ? await supabase.from('messages').select('*').in('booking_id', rows.map(r => r.id as string)).order('created_at') : { data: [] };
  // Only the customer can read a booking's start code; they show it to the companion at the venue.
  const codes = await Promise.all(rows.map(r => (cu && r.customer_id === cu.id && r.status === 'accepted' ? supabase.rpc('my_start_code', { b: r.id }).then(x => (x.data as string) ?? '') : '')));
  register(((cs ?? []) as Row[]).map(toCompanion), ((us ?? []) as Row[]).map(toCustomer));
  setLocal({
    live: true, signedIn: true,
    verified: true, // ponytail: ID and selfie checks aren't built yet, so any account may book; gate on customers.verified once KYC ships
    me: { customer: (cu?.id as string) ?? '', companion: (co?.id as string) ?? '' },
    photo: ((cu ?? co)?.photo_url as string) ?? undefined, bio: (cu?.bio as string) ?? '',
    ...(co ? { profile: { bio: (co.bio as string) ?? '', rates: (co.activities as State['profile']['rates']) ?? {}, availability: (co.availability as State['profile']['availability'])?.length ? co.availability as State['profile']['availability'] : Array(7).fill(null), minOutings: (co.min_outings as number) ?? 0, online: co.online !== false, venues: (co.venue_ids as string[]) ?? undefined, bioPending: !!co.bio_pending } } : {}),
    bookings: rows.map((r, i) => toBooking(r, codes[i])), messages: ((msgs ?? []) as Row[]).map(toMessage),
    reports: [], sos: [], blocked: ((bl ?? []) as Row[]).map(r => r.booking_id as string), syncError: undefined,
  });
  await Promise.all([loadQuestions(), loadMine()]);
  listen();
  return true;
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
        const { data } = await supabase.from('customers').select('*').eq('id', r.customer_id as string).maybeSingle();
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

/** Turn one store change into database writes. A failure shows in the header, so nothing is lost silently. */
export async function push(prev: State, next: State) {
  const fail = (what: string) => (e: { message: string } | null) => { if (e) setLocal({ syncError: `Couldn’t save ${what}. Check your connection and try again.` }); };
  const before = new Map(prev.bookings.map(b => [b.id, b]));
  for (const b of next.bookings) {
    const old = before.get(b.id);
    if (!old) {
      await supabase.from('bookings').insert({ id: b.id, customer_id: b.customerId, companion_id: b.companionId, activity: b.activity, venue_id: b.venueId, start_at: new Date(b.startAt).toISOString(), hours: b.hours, rate: b.rate }).then(r => fail('your request')(r.error));
    } else if (old !== b) {
      const patch: Row = { refund: b.refund ?? null, rated_by_customer: b.ratedByCustomer ?? null, rated_by_companion: b.ratedByCompanion ?? null, hold_reason: b.holdReason ?? null };
      if (b.status !== old.status && b.status !== 'checked_in') patch.status = b.status; // checked_in only via start_outing()
      await supabase.from('bookings').update(patch).eq('id', b.id).then(r => fail('that change')(r.error));
    }
  }
  const seen = new Set(prev.messages.map(m => m.id));
  for (const m of next.messages) {
    if (seen.has(m.id) || m.from === 'system' || m.flagged) continue; // notices come from the database; blocked text never leaves the phone
    await supabase.from('messages').insert({ booking_id: m.bookingId, sender: m.from, body: m.body }).then(r => fail('your message')(r.error));
  }
  const oldReports = new Set(prev.reports.map(r => r.id));
  for (const r of next.reports.filter(x => !oldReports.has(x.id)))
    await supabase.from('reports').insert({ id: r.id, booking_id: r.bookingId, by_id: r.by, against_id: r.against, category: r.category, detail: r.detail }).then(x => fail('your report')(x.error));
  const oldSos = new Set(prev.sos.map(s => s.id));
  for (const s of next.sos.filter(x => !oldSos.has(x.id)))
    await supabase.from('sos_events').insert({ id: s.id, booking_id: s.bookingId, by_id: s.by, timeline: s.timeline }).then(x => fail('the SOS alert. Call 112 now')(x.error));
  for (const [cid, list] of Object.entries(next.questions)) {
    for (const body of list.slice((prev.questions[cid] ?? []).length))
      await supabase.from('questions').insert({ companion_id: cid, customer_id: next.me.customer, body }).then(x => fail('your question')(x.error));
  }
  if (next.me.companion && prev.profile !== next.profile) {
    const p = next.profile;
    await supabase.from('companions').update({ bio: p.bio, activities: p.rates, availability: p.availability, min_outings: p.minOutings, online: p.online, venue_ids: p.venues ?? null, bio_pending: !!p.bioPending })
      .eq('id', next.me.companion).then(x => fail('your profile')(x.error));
  }
  for (const id of next.blocked.filter(x => !prev.blocked.includes(x)))
    await supabase.from('blocks').insert({ booking_id: id }).then(x => fail('the block')(x.error));
}

/** The companion types the customer's code; the database checks it and starts the outing. */
export async function startOuting(bookingId: string, code: string) {
  const { data } = await supabase.rpc('start_outing', { b: bookingId, code });
  return data === true;
}
