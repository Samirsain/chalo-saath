// Run: node lib/rules.check.ts   (Node 24 strips types natively)
import assert from 'node:assert/strict';
import { checkMessage, refundPercent, slotProblem, price, atIST, lapsed, indianMobile } from './rules.ts';

const blocked = (s: string) => checkMessage(s).action === 'block';
const flagged = (s: string) => checkMessage(s).action === 'flag';

// contact details, in all their disguises
assert(blocked('call me 9876543210'));
assert(blocked('+91 98765 43210'));
assert(blocked('98-765-432-10 ok?'));
assert(blocked('nine eight seven six five four three two one zero'));
assert(blocked('mail me at kavya.s@gmail.com'));
assert(blocked('pay on kavya@okaxis'));
assert(blocked('check www.example.com'));
assert(blocked('add me on insta'));
assert(blocked('dm @kavya_travels'));
assert(blocked('come to flat no 42'));
assert(blocked('want a body massage'));
// risky but not certain: sent and flagged
assert(flagged('which hotel are you near?'));
assert(flagged('can we meet at night'));
// normal coordination passes
for (const ok of ['See you at Patrika Gate at 10:30!', 'I will wear a blue kurta', 'Running 5 min late, sorry', 'Is 2 hours ok for ₹450 per hour?', 'Shall we try the kachori stall?']) {
  assert.equal(checkMessage(ok).action, 'send', ok);
}
// no false hits inside words
assert.equal(checkMessage('the classroom was nice').action, 'send');
assert.equal(checkMessage('Essex fans?').action, 'send');

// cancellation policy
const start = Date.UTC(2026, 11, 20, 5, 0);
assert.equal(refundPercent(start, start - 30 * 36e5, 'customer'), 100);
assert.equal(refundPercent(start, start - 10 * 36e5, 'customer'), 50);
assert.equal(refundPercent(start, start - 1 * 36e5, 'customer'), 0);
assert.equal(refundPercent(start, start - 1 * 36e5, 'companion'), 100);

// booking windows (IST), venue hours, durations
const now = atIST(0, 6);
assert.equal(slotProblem(atIST(1, 10, 0, now), 2, false, [8, 22], now), null);
assert.match(slotProblem(atIST(1, 21, 0, now), 2, false, [8, 22], now)!, /8am and 10pm/);
assert.match(slotProblem(atIST(1, 7, 0, now), 1, false, [8, 22], now)!, /8am and 10pm/);
assert.match(slotProblem(atIST(1, 10, 0, now), 5, false, [8, 22], now)!, /1 to 4/);
assert.equal(slotProblem(atIST(1, 10, 0, now), 8, true, [8, 22], now), null);
assert.match(slotProblem(atIST(1, 16, 0, now), 2, false, [8, 17], now)!, /venue/);
assert.match(slotProblem(atIST(-1, 10, 0, now), 1, false, [8, 22], now)!, /future/);

// a request lapses after 6 hours, or when the outing would have started
const asked = { status: 'requested', createdAt: now, startAt: now + 30 * 36e5 };
assert(!lapsed(asked, now + 5.9 * 36e5));
assert(lapsed(asked, now + 6 * 36e5));
assert(lapsed({ ...asked, startAt: now + 36e5 }, now + 36e5));
assert(!lapsed({ ...asked, status: 'accepted' }, now + 99 * 36e5));

// emergency contact numbers
for (const n of ['9812345678', '98123 45678', '+91 98123-45678', '09812345678', '919812345678']) assert.equal(indianMobile(n), '+919812345678');
for (const n of ['12345', '5812345678', '98123456789', 'abc', '']) assert.equal(indianMobile(n), null);

// money: no platform fee for now, so the customer pays exactly what the companion receives
assert.deepEqual(price(450, 2), { subtotal: 900, fee: 0, gst: 0, total: 900, net: 900 });

console.log('rules.check: all passed');
