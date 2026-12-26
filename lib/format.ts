// Hand-rolled IST formatting: identical on server and browser, so no hydration mismatches.
const IST = 5.5 * 36e5;
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const clock = (h: number, m = 0) => `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h >= 12 ? 'pm' : 'am'}`;

/** ["Sat", 27, "Dec"] in India time. */
export function dayParts(ts: number): [string, number, string] {
  const d = new Date(ts + IST);
  return [DAY[d.getUTCDay()], d.getUTCDate(), MON[d.getUTCMonth()]];
}

export function when(ts: number): string {
  const d = new Date(ts + IST);
  return `${DAY[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}, ${clock(d.getUTCHours(), d.getUTCMinutes())}`;
}

export function timeOf(ts: number): string {
  const d = new Date(ts + IST);
  return clock(d.getUTCHours(), d.getUTCMinutes());
}

/** "Today", "Tomorrow", "In 3 days", else the date. Counts days in India, not 24-hour spans. */
export function dayWord(ts: number, now: number): string {
  const n = Math.floor((ts + IST) / 864e5) - Math.floor((now + IST) / 864e5);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? `In ${n} days` : dayParts(ts).join(' ');
}

export const span = (start: number, hours: number) => `${when(start)} to ${timeOf(start + hours * 36e5)}`;

/** ₹ with Indian digit grouping (1,00,000). */
export const inr = (n: number) => '₹' + Math.round(n).toString().replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');

export const hoursLabel = (h: number) => `${h} hour${h === 1 ? '' : 's'}`;
