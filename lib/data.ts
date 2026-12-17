// Sample data for the clickable prototype. Every person here is fictional.
import { atIST } from './rules';

export type ActivityKey = 'cafe' | 'walk' | 'event' | 'shopping' | 'sports' | 'practice';
export type CityKey = 'jaipur' | 'hanumangarh' | 'jodhpur' | 'udaipur' | 'chandigarh';

export const ACTIVITIES: Record<ActivityKey, { label: string; short: string; blurb: string; venueKinds: string[]; art?: string; artAlt?: string }> = {
  cafe: { label: 'Cafe and conversation', short: 'Cafe', blurb: 'Chai or coffee at a busy, approved cafe.', art: '/images/activities/cafe-and-conversation.webp', artAlt: 'Two friends laughing over cutting chai and samosas at an outdoor cafe in Jaipur', venueKinds: ['Cafe', 'Mall'] },
  walk: { label: 'City walk', short: 'City walk', blurb: 'Heritage walks, gates, museums and markets in daylight.', art: '/images/activities/city-walk.webp', artAlt: 'Two friends on a heritage walk through Jaipur’s pink-sandstone bazaar, one pointing out a carved balcony', venueKinds: ['Monument', 'Museum', 'Park', 'Market'] },
  event: { label: 'Event plus-one', short: 'Event plus-one', blurb: 'A polite plus-one for a wedding, office party or college event.', art: '/images/activities/event-plus-one.webp', artAlt: 'A young man greeting a family with namaste at a wedding lawn decorated with marigold garlands', venueKinds: ['Event hall'] },
  shopping: { label: 'Shopping help', short: 'Shopping', blurb: 'A local who knows the bazaars and fair prices.', art: '/images/activities/shopping-help.webp', artAlt: 'Two friends choosing an embroidered kurta at a Jaipur bazaar stall while the shopkeeper smiles', venueKinds: ['Market', 'Mall'] },
  sports: { label: 'Gym or sports partner', short: 'Gym or sports', blurb: 'A partner for the gym, badminton, cricket or a brisk walk.', art: '/images/activities/gym-or-sports.webp', artAlt: 'Two friends jogging side by side on a park track, with a badminton game behind them', venueKinds: ['Sports', 'Gym', 'Park'] },
  practice: { label: 'Conversation practice', short: 'Conversation practice', blurb: 'Practise English or interview answers, calmly.', art: '/images/activities/conversation-practice.webp', artAlt: 'Two people practising conversation at a library table with notebooks and a laptop', venueKinds: ['Cafe', 'Museum'] },
};
export const ACTIVITY_KEYS = Object.keys(ACTIVITIES) as ActivityKey[];

export const CITIES: Record<CityKey, { name: string; status: 'live' | 'pilot' | 'waitlist' }> = {
  jaipur: { name: 'Jaipur', status: 'live' },
  hanumangarh: { name: 'Hanumangarh', status: 'pilot' },
  jodhpur: { name: 'Jodhpur', status: 'waitlist' },
  udaipur: { name: 'Udaipur', status: 'waitlist' },
  chandigarh: { name: 'Chandigarh', status: 'waitlist' },
};
export const RATE_RANGE = { min: 250, max: 1500 };

export type Venue = { id: string; city: CityKey; name: string; kind: string; area: string; hours: [number, number]; partner?: boolean };
// Public landmarks are real places; cafes, gym and event lawns are fictional. "Safe Venue partner" only marks fictional ones.
export const VENUES: Venue[] = [
  { id: 'v-albert', city: 'jaipur', name: 'Albert Hall Museum', kind: 'Museum', area: 'Ram Niwas Garden', hours: [9, 17] },
  { id: 'v-patrika', city: 'jaipur', name: 'Patrika Gate, Jawahar Circle', kind: 'Monument', area: 'Jawahar Circle', hours: [8, 19] },
  { id: 'v-central', city: 'jaipur', name: 'Central Park, main gate', kind: 'Park', area: 'C-Scheme', hours: [8, 18] },
  { id: 'v-amer', city: 'jaipur', name: 'Amer Fort, main courtyard', kind: 'Monument', area: 'Amer', hours: [9, 17] },
  { id: 'v-johari', city: 'jaipur', name: 'Johari Bazaar', kind: 'Market', area: 'Walled City', hours: [10, 20] },
  { id: 'v-gulmohar', city: 'jaipur', name: 'Gulmohar Café', kind: 'Cafe', area: 'C-Scheme', hours: [9, 22], partner: true },
  { id: 'v-kitab', city: 'jaipur', name: 'Kitab Ghar Book Café', kind: 'Cafe', area: 'Malviya Nagar', hours: [10, 21], partner: true },
  { id: 'v-wtp', city: 'jaipur', name: 'World Trade Park, food court', kind: 'Mall', area: 'Malviya Nagar', hours: [10, 22] },
  { id: 'v-sms', city: 'jaipur', name: 'SMS Stadium, public courts', kind: 'Sports', area: 'Tonk Road', hours: [8, 20] },
  { id: 'v-fitzone', city: 'jaipur', name: 'FitZone Gym', kind: 'Gym', area: 'Vaishali Nagar', hours: [8, 21], partner: true },
  { id: 'v-shree', city: 'jaipur', name: 'Shree Vatika Lawns', kind: 'Event hall', area: 'Ajmer Road', hours: [8, 22] },
  { id: 'v-bhatner', city: 'hanumangarh', name: 'Bhatner Fort', kind: 'Monument', area: 'Hanumangarh Town', hours: [9, 17] },
  { id: 'v-ghaggar', city: 'hanumangarh', name: 'Ghaggar View Café', kind: 'Cafe', area: 'Junction', hours: [9, 21], partner: true },
  { id: 'v-nehru', city: 'hanumangarh', name: 'Nehru Park', kind: 'Park', area: 'Junction', hours: [8, 18] },
];
export const venue = (id: string) => VENUES.find(v => v.id === id)!;

export type Review = { by: string; stars: number; tags: string[]; text: string; when: string };
export type Companion = {
  id: string; name: string; gender: 'Woman' | 'Man'; ageRange: string; city: CityKey; languages: string[];
  activities: Partial<Record<ActivityKey, number>>; bio: string; rating: number; outings: number;
  responseMins: number; cancelRate: number; police: boolean; tint: string;
  availability: ([number, number] | null)[]; // Mon..Sun, hours
  reviews: Review[];
};

const WEEKEND: ([number, number] | null)[] = [null, null, null, [17, 21], [17, 21], [9, 20], [9, 20]];
const DAYS: ([number, number] | null)[] = [[10, 19], [10, 19], [10, 19], [10, 19], [10, 19], [10, 16], null];
const EVENINGS: ([number, number] | null)[] = [[17, 21], [17, 21], [17, 21], [17, 21], [17, 22], [10, 22], [10, 22]];

export const COMPANIONS: Companion[] = [
  { id: 'c-kavya', name: 'Kavya', gender: 'Woman', ageRange: '22 to 25', city: 'jaipur', languages: ['Hindi', 'English', 'Rajasthani'], activities: { walk: 450, cafe: 400, practice: 500 }, bio: 'History graduate who loves old Jaipur. I can show you the walled city gates, the best kachori stall and the quiet galleries of Albert Hall.', rating: 4.9, outings: 64, responseMins: 18, cancelRate: 1, police: true, tint: '#037D70', availability: WEEKEND, reviews: [
    { by: 'Neha', stars: 5, tags: ['Punctual', 'Knows the city'], text: 'Walked us through three gates and a museum without rushing. Felt like a friend from Jaipur.', when: 'Nov 2026' },
    { by: 'Rakesh', stars: 5, tags: ['Good conversation'], text: 'Booked for my mother, who wanted to see Albert Hall. Very patient and kind.', when: 'Oct 2026' },
  ] },
  { id: 'c-rohan', name: 'Rohan', gender: 'Man', ageRange: '26 to 29', city: 'jaipur', languages: ['Hindi', 'English'], activities: { sports: 350, walk: 400, event: 600 }, bio: 'Weekend cricketer and gym regular. Happy to be your workout partner, or a calm plus-one at an office party or family function.', rating: 4.8, outings: 41, responseMins: 25, cancelRate: 2, police: false, tint: '#134E4A', availability: EVENINGS, reviews: [
    { by: 'Kunal', stars: 5, tags: ['Punctual', 'Respectful'], text: 'Good badminton partner, pushed me just enough.', when: 'Dec 2026' },
  ] },
  { id: 'c-meher', name: 'Meher', gender: 'Woman', ageRange: '26 to 29', city: 'jaipur', languages: ['Hindi', 'English', 'Punjabi'], activities: { practice: 600, cafe: 500, shopping: 450 }, bio: 'I teach spoken English part-time. Over chai we can practise interview answers, or just talk about books in English.', rating: 4.9, outings: 88, responseMins: 12, cancelRate: 0, police: true, tint: '#B45309', availability: DAYS, reviews: [
    { by: 'Pooja', stars: 5, tags: ['Good conversation', 'Helpful'], text: 'Two sessions before my interview and I felt ready. Clear and encouraging.', when: 'Dec 2026' },
    { by: 'Amit', stars: 4, tags: ['Punctual'], text: 'Useful practice. Would book again.', when: 'Nov 2026' },
  ] },
  { id: 'c-imran', name: 'Imran', gender: 'Man', ageRange: '30 to 35', city: 'jaipur', languages: ['Hindi', 'English', 'Urdu'], activities: { walk: 550, shopping: 450, cafe: 400 }, bio: 'Heritage walk leader for eight years. Bazaar shopping without tourist prices, and a story behind every gate.', rating: 4.7, outings: 120, responseMins: 30, cancelRate: 3, police: true, tint: '#0E7490', availability: DAYS, reviews: [
    { by: 'Sarah', stars: 5, tags: ['Knows the city'], text: 'Best way to see Johari Bazaar. Helped me buy block-print fabric at fair prices.', when: 'Nov 2026' },
  ] },
  { id: 'c-sunita', name: 'Sunita', gender: 'Woman', ageRange: '55 to 60', city: 'jaipur', languages: ['Hindi', 'English', 'Marwari'], activities: { cafe: 350, practice: 400, walk: 350 }, bio: 'Retired school teacher. I enjoy slow walks in Central Park and good conversation, in Hindi or English. Families booking for a parent are welcome.', rating: 5, outings: 37, responseMins: 40, cancelRate: 0, police: true, tint: '#7C2D12', availability: DAYS, reviews: [
    { by: 'Harish', stars: 5, tags: ['Respectful', 'Good conversation'], text: 'Booked for my father every Thursday. He looks forward to it all week.', when: 'Dec 2026' },
  ] },
  { id: 'c-aman', name: 'Aman', gender: 'Man', ageRange: '22 to 25', city: 'jaipur', languages: ['Hindi', 'English', 'Punjabi'], activities: { sports: 300, cafe: 300, event: 500 }, bio: 'Engineering student and badminton player. Punctual to a fault.', rating: 4.6, outings: 15, responseMins: 20, cancelRate: 4, police: false, tint: '#1D4ED8', availability: WEEKEND, reviews: [
    { by: 'Varun', stars: 4, tags: ['Punctual'], text: 'Good game at SMS Stadium.', when: 'Nov 2026' },
  ] },
  { id: 'c-ritika', name: 'Ritika', gender: 'Woman', ageRange: '26 to 29', city: 'jaipur', languages: ['Hindi', 'English'], activities: { event: 700, shopping: 500, cafe: 450 }, bio: 'Event manager by day. I know how wedding functions run and can help you feel at ease at one.', rating: 4.8, outings: 52, responseMins: 22, cancelRate: 1, police: false, tint: '#9D174D', availability: EVENINGS, reviews: [
    { by: 'Mehul', stars: 5, tags: ['Presentable', 'Respectful'], text: 'Attended my colleague’s reception with me. Made a stressful evening easy.', when: 'Nov 2026' },
  ] },
  { id: 'c-vikram', name: 'Vikram', gender: 'Man', ageRange: '35 to 40', city: 'jaipur', languages: ['Hindi', 'English', 'Rajasthani'], activities: { walk: 500, event: 650, practice: 550 }, bio: 'Former bank manager and amateur photographer. Good with families, elders and first-time visitors.', rating: 4.9, outings: 73, responseMins: 35, cancelRate: 1, police: true, tint: '#4D7C0F', availability: DAYS, reviews: [
    { by: 'Anita', stars: 5, tags: ['Knows the city', 'Helpful'], text: 'Showed my parents Amer Fort at their pace.', when: 'Oct 2026' },
  ] },
  { id: 'c-ananya', name: 'Ananya', gender: 'Woman', ageRange: '18 to 21', city: 'jaipur', languages: ['Hindi', 'English'], activities: { practice: 350, cafe: 350, shopping: 350 }, bio: 'Literature student. Let’s practise English conversation, or find the city’s best bookshops.', rating: 4.7, outings: 9, responseMins: 15, cancelRate: 0, police: false, tint: '#6D28D9', availability: WEEKEND, reviews: [] },
  { id: 'c-farhan', name: 'Farhan', gender: 'Man', ageRange: '26 to 29', city: 'jaipur', languages: ['Hindi', 'English', 'Urdu'], activities: { sports: 400, walk: 400 }, bio: 'Runner and trekking club volunteer. Morning walks in Central Park are my favourite thing.', rating: 4.8, outings: 33, responseMins: 28, cancelRate: 2, police: false, tint: '#0F766E', availability: DAYS, reviews: [] },
  { id: 'c-gurpreet', name: 'Gurpreet', gender: 'Woman', ageRange: '30 to 35', city: 'hanumangarh', languages: ['Hindi', 'Punjabi', 'English'], activities: { cafe: 300, walk: 300, practice: 350 }, bio: 'Teacher at a local coaching centre. Happy to show newcomers around town.', rating: 4.9, outings: 7, responseMins: 30, cancelRate: 0, police: true, tint: '#037D70', availability: DAYS, reviews: [] },
  { id: 'c-mahesh', name: 'Mahesh', gender: 'Man', ageRange: '55 to 60', city: 'hanumangarh', languages: ['Hindi', 'Rajasthani'], activities: { walk: 250, cafe: 250 }, bio: 'Retired from the railways. I know Bhatner Fort’s history better than most.', rating: 5, outings: 5, responseMins: 45, cancelRate: 0, police: true, tint: '#B45309', availability: DAYS, reviews: [] },
];
export const companion = (id: string) => COMPANIONS.find(c => c.id === id);
export const ME_COMPANION = 'c-rohan'; // whose dashboard /partner shows

// ---------------------------------------------------------------- bookings

export type Status = 'requested' | 'accepted' | 'declined' | 'cancelled_customer' | 'cancelled_companion' | 'checked_in' | 'completed' | 'reported' | 'refunded' | 'paid_out';
export const STATUS_LABEL: Record<Status, string> = {
  requested: 'Requested', accepted: 'Accepted', declined: 'Declined', cancelled_customer: 'Cancelled by you', cancelled_companion: 'Cancelled by companion',
  checked_in: 'Checked in', completed: 'Completed', reported: 'Reported', refunded: 'Cancelled', paid_out: 'Completed',
};

export type Customer = { id: string; name: string; outings: number; rating: number | null; verified: 'ID + selfie' | 'Pending'; joinedDaysAgo: number };
export const CUSTOMERS: Customer[] = [
  { id: 'u-arjun', name: 'Arjun', outings: 3, rating: 4.9, verified: 'ID + selfie', joinedDaysAgo: 40 },
  { id: 'u-kunal', name: 'Kunal', outings: 6, rating: 4.8, verified: 'ID + selfie', joinedDaysAgo: 90 },
  { id: 'u-meera', name: 'Meera', outings: 0, rating: null, verified: 'ID + selfie', joinedDaysAgo: 1 },
  { id: 'u-dev', name: 'Dev', outings: 2, rating: 4.7, verified: 'ID + selfie', joinedDaysAgo: 25 },
  { id: 'u-sameer', name: 'Sameer', outings: 1, rating: 3.1, verified: 'ID + selfie', joinedDaysAgo: 12 },
];
export const ME_CUSTOMER = 'u-arjun';
export const customer = (id: string) => CUSTOMERS.find(c => c.id === id) ?? { id, name: 'Customer', outings: 0, rating: null, verified: 'Pending' as const, joinedDaysAgo: 0 };

/** Rows loaded from Supabase join or replace the seed rows, so companion() and customer() find them. */
// ponytail: module-level arrays, fine at one-city scale; move to a query cache if the lists grow large
export function register(cs: Companion[], us: Customer[]) {
  for (const c of cs) { const i = COMPANIONS.findIndex(x => x.id === c.id); if (i < 0) COMPANIONS.push(c); else COMPANIONS[i] = c; }
  for (const u of us) { const i = CUSTOMERS.findIndex(x => x.id === u.id); if (i < 0) CUSTOMERS.push(u); else CUSTOMERS[i] = u; }
}

export type Booking = {
  id: string; customerId: string; companionId: string; activity: ActivityKey; venueId: string;
  startAt: number; hours: number; rate: number; status: Status; startCode: string; createdAt: number;
  refund?: number; ratedByCustomer?: number; ratedByCompanion?: number; risk?: string[]; holdReason?: string;
};
export type Message = { id: string; bookingId: string; from: 'customer' | 'companion' | 'system'; body: string; at: number; flagged?: string };
export type Report = { id: string; bookingId: string; by: string; against: string; category: string; detail: string; at: number; status: 'open' | 'actioned' | 'dismissed'; action?: string };
export type SosEvent = { id: string; bookingId: string; by: string; at: number; resolvedAt?: number; timeline: string[] };

export type State = {
  live?: boolean; // signed in to a real account: lib/live.ts keeps the data below in step with Supabase
  me: { customer: string; companion: string }; // the signed-in person's ids; empty when they have no such account
  syncError?: string;
  signedIn: boolean;
  verified: boolean;
  photo?: string; // the customer's own profile photo; the prototype keeps it on this device as a small JPEG data URL
  photos?: string[]; // photos the customer uploads to their profile, newest first, same on-device storage
  posts?: Record<string, string[]>; // photos each companion uploads, by companion id, newest first, same on-device storage
  emergency: { name: string; phone: string } | null;
  bookings: Booking[];
  messages: Message[];
  questions: Record<string, string[]>; // companion id -> what this customer asked, oldest first
  answers?: Record<string, (string | null)[]>; // the companion's reply to each, same order
  inbox?: { id: string; customerId: string; body: string; reply: string | null }[]; // questions a companion has received, newest first
  reports: Report[];
  sos: SosEvent[];
  blocked: string[];
  waitlist: string[];
  decisions: Record<string, string>; // admin queue item id -> outcome
  profile: { bio: string; rates: Partial<Record<ActivityKey, number>>; availability: ([number, number] | null)[]; minOutings: number; online: boolean; venues?: string[]; bioPending?: boolean };
};

export function seedState(now = Date.now()): State {
  const t = (days: number, hour: number, min = 0) => atIST(days, hour, min, now);
  const b = (o: Partial<Booking> & Pick<Booking, 'id' | 'customerId' | 'companionId' | 'activity' | 'venueId' | 'startAt' | 'hours' | 'rate' | 'status'>): Booking =>
    ({ startCode: String(1000 + ((o.id.charCodeAt(2) * 7919) % 9000)), createdAt: o.startAt - 3 * 864e5, ...o });
  const rohan = companion(ME_COMPANION)!;
  return {
    me: { customer: ME_CUSTOMER, companion: ME_COMPANION },
    signedIn: true,
    verified: true,
    emergency: { name: 'Ritu (sister)', phone: '+91 98xxxxxx21' },
    bookings: [
      b({ id: 'b-101', customerId: ME_CUSTOMER, companionId: 'c-kavya', activity: 'walk', venueId: 'v-patrika', startAt: t(1, 10), hours: 2, rate: 450, status: 'accepted', startCode: '4821' }),
      b({ id: 'b-102', customerId: ME_CUSTOMER, companionId: 'c-rohan', activity: 'sports', venueId: 'v-sms', startAt: t(3, 18), hours: 1, rate: 350, status: 'requested', createdAt: now - 40 * 6e4 }),
      b({ id: 'b-090', customerId: ME_CUSTOMER, companionId: 'c-meher', activity: 'practice', venueId: 'v-kitab', startAt: t(-1, 16), hours: 2, rate: 600, status: 'completed' }),
      b({ id: 'b-080', customerId: ME_CUSTOMER, companionId: 'c-imran', activity: 'shopping', venueId: 'v-johari', startAt: t(-9, 11), hours: 2, rate: 450, status: 'refunded', refund: 100 }),
      b({ id: 'b-070', customerId: ME_CUSTOMER, companionId: 'c-sunita', activity: 'cafe', venueId: 'v-gulmohar', startAt: t(-20, 11), hours: 1, rate: 350, status: 'paid_out', ratedByCustomer: 5 }),
      // Rohan's side
      b({ id: 'b-201', customerId: 'u-kunal', companionId: 'c-rohan', activity: 'sports', venueId: 'v-fitzone', startAt: t(2, 19), hours: 1, rate: 350, status: 'requested', createdAt: now - 2 * 36e5 }),
      b({ id: 'b-202', customerId: 'u-meera', companionId: 'c-rohan', activity: 'event', venueId: 'v-shree', startAt: t(4, 18), hours: 3, rate: 600, status: 'requested', createdAt: now - 4.5 * 36e5, risk: ['New account (1 day old)', 'No completed outings yet'] }),
      b({ id: 'b-203', customerId: 'u-dev', companionId: 'c-rohan', activity: 'walk', venueId: 'v-central', startAt: t(0, 17), hours: 1, rate: rohan.activities.walk!, status: 'accepted' }),
      b({ id: 'b-190', customerId: 'u-kunal', companionId: 'c-rohan', activity: 'sports', venueId: 'v-sms', startAt: t(-2, 18), hours: 1, rate: 350, status: 'paid_out', ratedByCustomer: 5 }),
      b({ id: 'b-191', customerId: 'u-dev', companionId: 'c-rohan', activity: 'walk', venueId: 'v-albert', startAt: t(-3, 10), hours: 2, rate: 400, status: 'paid_out', ratedByCustomer: 5 }),
      b({ id: 'b-192', customerId: 'u-kunal', companionId: 'c-rohan', activity: 'event', venueId: 'v-shree', startAt: t(-1, 18), hours: 4, rate: 600, status: 'completed', ratedByCustomer: 5 }),
      b({ id: 'b-193', customerId: 'u-sameer', companionId: 'c-rohan', activity: 'sports', venueId: 'v-fitzone', startAt: t(-4, 19), hours: 1, rate: 350, status: 'reported', holdReason: 'Report open: customer asked to move off-app' }),
    ],
    messages: [
      { id: 'm1', bookingId: 'b-101', from: 'system', body: 'Kavya accepted. Chat and calls are open until 24 hours after the outing.', at: now - 26 * 36e5 },
      { id: 'm2', bookingId: 'b-101', from: 'companion', body: 'Namaste Arjun! I’ll be at the main arch of Patrika Gate at 10. I’ll wear a mustard dupatta.', at: now - 25 * 36e5 },
      { id: 'm3', bookingId: 'b-101', from: 'customer', body: 'Perfect, see you there. Can we end near a chai stall?', at: now - 24.8 * 36e5 },
      { id: 'm4', bookingId: 'b-101', from: 'companion', body: 'Yes, there’s a good one on the way back. 🙂', at: now - 24.5 * 36e5 },
      { id: 'm5', bookingId: 'b-203', from: 'system', body: 'You accepted. Chat and calls are open until 24 hours after the outing.', at: now - 20 * 36e5 },
      { id: 'm6', bookingId: 'b-203', from: 'customer', body: 'See you at the main gate at 5!', at: now - 19 * 36e5 },
      { id: 'm7', bookingId: 'b-193', from: 'customer', body: 'Let’s skip the app next time, what’s your number', at: t(-4, 19, 20), flagged: 'Blocked: off-app request' },
      { id: 'm8', bookingId: 'b-193', from: 'customer', body: 'which hotel gym do you go to at night', at: t(-4, 19, 21), flagged: 'Flagged: hotel, night' },
    ],
    questions: {},
    reports: [
      { id: 'r-1', bookingId: 'b-193', by: 'c-rohan', against: 'u-sameer', category: 'Asked to move off-app', detail: 'Asked for my number twice and about a hotel at night.', at: t(-4, 20, 15), status: 'open' },
      { id: 'r-2', bookingId: 'b-150', by: 'u-dev', against: 'c-aman', category: 'Late or no-show', detail: 'Arrived 25 minutes late without a message.', at: t(-6, 12, 30), status: 'open' },
    ],
    sos: [
      { id: 's-1', bookingId: 'b-142', by: 'c-ritika', at: t(-8, 18, 42), resolvedAt: t(-8, 18, 53), timeline: ['18:42 SOS pressed at Shree Vatika Lawns', '18:43 Safety team called Ritika (answered in 40 s)', '18:44 Emergency contact sent live location', '18:51 Ritika left using “fake call”; safe at home 19:20', '19:30 Customer suspended pending review'] },
    ],
    blocked: [],
    waitlist: [],
    decisions: {},
    profile: { bio: rohan.bio, rates: { ...rohan.activities }, availability: [...rohan.availability], minOutings: 0, online: true },
  };
}

// ---------------------------------------------------------------- admin queues (static seeds; outcomes live in state.decisions)

export const VERIFICATION_QUEUE = [
  { id: 'q-v1', name: 'Pallavi', role: 'Companion', city: 'Jaipur', idType: 'DigiLocker Aadhaar', selfieMatch: 0.97, dob: '2001', quiz: '5/5', submitted: '2 h ago' },
  { id: 'q-v2', name: 'Harsh', role: 'Companion', city: 'Jaipur', idType: 'PAN', selfieMatch: 0.71, dob: '1998', quiz: '4/5', submitted: '5 h ago', note: 'Low selfie match. Ask for a retake.' },
  { id: 'q-v3', name: 'Tanvi', role: 'Customer', city: 'Jaipur', idType: 'DigiLocker Aadhaar', selfieMatch: 0.95, dob: '2009', quiz: 'Not taken', submitted: '1 h ago', note: 'Date of birth shows under 18. Must be rejected.' },
];
export const MODERATION_QUEUE = [
  { id: 'q-m1', kind: 'Photo', who: 'Pallavi', detail: 'Head-and-shoulders photo, outdoor, daylight', auto: 'SafeSearch: very unlikely, Face match 0.96, Not stock' },
  { id: 'q-m2', kind: 'Photo', who: 'Harsh', detail: 'Gym mirror selfie, shirtless', auto: 'SafeSearch: possible (racy), Face match 0.88' },
  { id: 'q-m3', kind: 'Bio', who: 'Nikhil', detail: '“Fun guy, available late nights, ping me on insta for private plans”', auto: 'Blocked words: insta, private, Flag: night' },
];
export const VENUE_SUGGESTIONS = [
  { id: 'q-s1', name: 'Tapri-style tea stall, Statue Circle', by: 'Customer Neha', category: 'Cafe', auto: 'Category OK' },
  { id: 'q-s2', name: 'Hotel Royal Inn, lobby lounge', by: 'Customer Sameer', category: 'Lodging', auto: 'Lodging category is never allowed' },
];
export const USERS = [
  { id: 'u-arjun', name: 'Arjun', role: 'Customer', city: 'Jaipur', status: 'Active', signals: 0 },
  { id: 'u-sameer', name: 'Sameer', role: 'Customer', city: 'Jaipur', status: 'Active', signals: 2 },
  { id: 'u-meera', name: 'Meera', role: 'Customer', city: 'Jaipur', status: 'Active', signals: 0 },
  { id: 'c-aman', name: 'Aman', role: 'Companion', city: 'Jaipur', status: 'Active', signals: 1 },
  { id: 'c-kavya', name: 'Kavya', role: 'Companion', city: 'Jaipur', status: 'Active', signals: 0 },
  { id: 'u-x91', name: 'Nikhil', role: 'Companion applicant', city: 'Jaipur', status: 'Profile paused', signals: 3 },
];
export const GRIEVANCES = [
  { id: 'g-14', at: '12 Dec', from: 'Customer', topic: 'Refund for late companion cancellation', status: 'Resolved in 2 days: full refund' },
  { id: 'g-15', at: '14 Dec', from: 'Companion', topic: 'Appeal against 7-day suspension', status: 'Open, due 21 Dec' },
  { id: 'g-16', at: '15 Dec', from: 'Police, Jaipur (Ashok Nagar)', topic: 'Records request for booking b-142', status: 'Open: legal review' },
];
export const METRICS = [
  { label: 'Serious safety incidents', value: '0', target: '0', ok: true },
  { label: 'Report rate', value: '1.6%', target: 'Under 2%', ok: true },
  { label: 'Time to action on a report', value: '1 h 20 m', target: 'Under 2 h', ok: true },
  { label: 'SOS response time', value: '1 m 05 s', target: 'Under 3 min', ok: true },
  { label: 'Completed outings (month 2)', value: '214', target: '300 by month 3', ok: false },
  { label: 'Booking acceptance rate', value: '68%', target: 'Over 60%', ok: true },
  { label: 'Companion cancellation rate', value: '3.1%', target: 'Under 5%', ok: true },
  { label: 'Repeat customers', value: '22%', target: 'Over 25%', ok: false },
  { label: 'Average rating', value: '4.7', target: '4.5+', ok: true },
  { label: 'Off-app attempts', value: '0.8% of messages', target: 'Falling monthly', ok: true },
];
