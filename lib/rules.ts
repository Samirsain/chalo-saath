// Product rules from the PRD. Pure functions, no imports, so `node lib/rules.check.ts` can run them.

export const COMMISSION = 0; // no platform fee for now: customers pay companions in person at the meetup (owner decision 2026-12-17)
export const GST_ON_FEE = 0.18;
export const OPEN_HOUR = 8; // bookings 8am..10pm
export const CLOSE_HOUR = 22;
export const ACCEPT_WINDOW_H = 6;
export const PRE_BOOKING_QUESTIONS = 3;

const IST_OFFSET = 5.5 * 36e5;

/** Hour of day (fractional) in India time. */
export function istHour(ts: number): number {
  const d = new Date(ts + IST_OFFSET);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/** Timestamp for `hour:min` India time, `days` from today. */
export function atIST(days: number, hour: number, min = 0, now = Date.now()): number {
  const d = new Date(now + IST_OFFSET);
  d.setUTCHours(hour, min, 0, 0);
  return d.getTime() - IST_OFFSET + days * 864e5;
}

export function price(ratePerHour: number, hours: number) {
  const subtotal = ratePerHour * hours;
  const fee = Math.round(subtotal * COMMISSION);
  const gst = Math.round(fee * GST_ON_FEE);
  return { subtotal, fee, gst, total: subtotal + gst, net: subtotal - fee };
}

/** Refund percent per the suggested cancellation policy. */
export function refundPercent(startAt: number, cancelAt: number, by: 'customer' | 'companion'): number {
  if (by === 'companion') return 100;
  const hoursBefore = (startAt - cancelAt) / 36e5;
  if (hoursBefore > 24) return 100;
  if (hoursBefore >= 2) return 50;
  return 0;
}

/** Returns a reason the slot is not allowed, or null. */
export function slotProblem(startAt: number, hours: number, isEvent: boolean, venueHours: [number, number], now = Date.now()): string | null {
  const maxHours = isEvent ? 8 : 4;
  if (hours < 1 || hours > maxHours) return `Outings last 1 to ${maxHours} hours.`;
  if (startAt <= now) return 'Pick a time in the future.';
  const start = istHour(startAt);
  const end = start + hours;
  if (start < OPEN_HOUR || end > CLOSE_HOUR) return 'Outings run between 8am and 10pm.';
  if (start < venueHours[0] || end > venueHours[1]) return `This venue is open for outings ${fmtHour(venueHours[0])} to ${fmtHour(venueHours[1])}.`;
  return null;
}

/** Midnight in India at the start of the day `ts` falls on. */
export const istDay = (ts: number) => Math.floor((ts + IST_OFFSET) / 864e5) * 864e5 - IST_OFFSET;
/** Monday 0 to Sunday 6, for a day from istDay(). */
export const weekday = (day: number) => (new Date(day + IST_OFFSET).getUTCDay() + 6) % 7;

/** The hours an outing of this length can start on `day`: inside the companion's hours, between 8am and 10pm, and still ahead of now. */
export function startHours(free: [number, number] | null | undefined, hours: number, day: number, now: number): number[] {
  if (!free) return [];
  const from = Math.ceil(Math.max(free[0], OPEN_HOUR)), last = Math.min(free[1], CLOSE_HOUR) - hours;
  return Array.from({ length: Math.max(0, Math.floor(last - from) + 1) }, (_, i) => from + i).filter(h => day + h * 36e5 > now);
}

/** Kilometres between two [longitude, latitude] points. */
export function km(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180, dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// The same list guards the database (migration 0015). "Ghar" alone is fine: Ghanta Ghar and Kitab Ghar are public places.
const PRIVATE_PLACE = /\b(hotels?|motels?|lodge|oyo|hostels?|guest\s?house|apartments?|farm\s?house|(my|mera|mere|your|his|her)\s+(home|house|flat|room|place|ghar|kamra)|(house|flat|room|plot)\s*(no\.?|number|#)?\s*\d+)\b/i;

/** Why a place the customer named can't be used, or null. The companion also sees it on a map before accepting. */
export function placeProblem(name: string, kind?: string): string | null {
  if (kind === 'Hotel') return 'You can’t meet at a hotel. Move the pin to a public place next to it.';
  if (name.trim().length < 3) return 'Give this place a name, like “Central Park, main gate”.';
  if (PRIVATE_PLACE.test(name)) return 'Outings happen in public places, never hotels, homes or rooms. Please pick another place.';
  const r = checkMessage(name);
  return r.action === 'block' ? r.reason : null;
}

/** A request nobody answered in time: 6 hours, or the start of the outing if that comes first. */
export function lapsed(b: { status: string; createdAt: number; startAt: number }, now: number): boolean {
  return b.status === 'requested' && now >= Math.min(b.createdAt + ACCEPT_WINDOW_H * 36e5, b.startAt);
}

/** An Indian mobile number as +91XXXXXXXXXX, or null. Accepts spaces, dashes, 0 or +91 in front. */
export function indianMobile(raw: string): string | null {
  const d = raw.replace(/[\s\-()]/g, '').replace(/^(\+?91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

export function fmtHour(h: number): string {
  const hr = Math.floor(h) % 24;
  const suffix = hr >= 12 ? 'pm' : 'am';
  return `${hr % 12 || 12}${suffix}`;
}

// ---------------------------------------------------------------- message filter

export type FilterResult = { action: 'send' } | { action: 'block' | 'flag'; reason: string };

const NUMBER_WORDS: Record<string, string> = {
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
};

// ponytail: sample lists only. PRD says the real list must be built with local help (Hinglish slang) and reviewed monthly.
const EXPLICIT = ['sex', 'sexy', 'nude', 'nudes', 'hookup', 'hook up', 'sleep with', 'escort', 'body massage', 'hot pics', 'kiss', 'romance', 'girlfriend', 'boyfriend'];
const RISKY = ['room', 'hotel', 'night', 'overnight', 'extra service', 'full service', 'massage', 'my place', 'your place', 'alone', 'private', 'ghar', 'kamra', 'lodge'];

const BLOCKS: [RegExp, string][] = [
  [/(?:\+?91[\s-]*)?(?:\d[\s\-.()]*){10,}/, 'Phone numbers can’t be shared. Please keep talking here.'],
  [/[\w.+-]+@[\w-]+\.[a-z]{2,}/, 'Email addresses can’t be shared. Please keep talking here.'],
  [/\b[\w.-]{2,}@[a-z]{2,}\b/, 'UPI IDs can’t be shared. You pay in person, at the meetup.'],
  [/(https?:\/\/|www\.|\b[\w-]+\.(com|in|me|io|net|org|ly|link|co)\b)/, 'Links can’t be shared in chat.'],
  [/\b(insta(gram)?|snap(chat)?|telegram|whats\s?app|facebook|fb|wa\.me)\b|(^|\s)@[a-z0-9_.]{3,}/, 'Social handles and other apps can’t be shared. Chat stays here for everyone’s safety.'],
  [/\b(house|flat|room|plot|h)\s*(no\.?|number|#)\s*\d+/, 'Private addresses can’t be shared. Outings happen only in public places.'],
];

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine)\b/g, w => NUMBER_WORDS[w]);
}

function hasWord(text: string, word: string): boolean {
  return new RegExp(`(^|[^a-z])${word.replace(/ /g, '\\s+')}([^a-z]|$)`).test(text);
}

/** Chat, question, bio and review filter. Block = never sent; flag = sent and queued for the trust team. */
export function checkMessage(text: string): FilterResult {
  const t = normalise(text);
  for (const [re, reason] of BLOCKS) if (re.test(t)) return { action: 'block', reason };
  if (EXPLICIT.some(w => hasWord(t, w))) {
    return { action: 'block', reason: 'That message breaks the platonic rules. Requests for anything other than a public outing end accounts.' };
  }
  const risky = RISKY.find(w => hasWord(t, w));
  if (risky) return { action: 'flag', reason: `Sent, and marked for our trust team because it mentions “${risky}”. Outings stay in public places.` };
  return { action: 'send' };
}
