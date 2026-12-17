'use client';
import { useState } from 'react';
import { RATE_RANGE } from '@/lib/data';
import { inr } from '@/lib/format';
import { COMMISSION } from '@/lib/rules';

/** Net earnings example: what a companion keeps after the platform fee. */
export function Earnings() {
  const [rate, setRate] = useState(450);
  const [hours, setHours] = useState(8);
  const weekly = rate * hours * (1 - COMMISSION);
  return (
    <section className="card space-y-4 p-5" aria-labelledby="earn">
      <h2 id="earn" className="text-lg">What you could earn</h2>
      <label className="block"><span className="label">Your rate: {inr(rate)} an hour</span>
        <input type="range" min={RATE_RANGE.min} max={1000} step={50} value={rate} onChange={e => setRate(+e.target.value)} className="w-full accent-teal" />
      </label>
      <label className="block"><span className="label">Outing hours a week: {hours}</span>
        <input type="range" min={2} max={20} value={hours} onChange={e => setHours(+e.target.value)} className="w-full accent-teal" />
      </label>
      <dl className="space-y-1.5 border-t border-rule pt-4 text-sm">
        <div className="flex justify-between"><dt className="text-muted">Bookings a week</dt><dd className="tabular-nums">{inr(rate * hours)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Platform fee ({COMMISSION * 100}%)</dt><dd className="tabular-nums">− {inr(rate * hours * COMMISSION)}</dd></div>
        <div className="flex justify-between text-base font-semibold text-ink"><dt>You keep, per week</dt><dd className="tabular-nums">{inr(weekly)}</dd></div>
        <div className="flex justify-between text-muted"><dt>About a month</dt><dd className="tabular-nums">{inr(weekly * 4.3)}</dd></div>
      </dl>
      <p className="text-xs text-muted">An example, not a promise. You set your rate within {inr(RATE_RANGE.min)} to {inr(RATE_RANGE.max)} an hour. Paid to your bank or UPI 24 hours after each clean outing.</p>
    </section>
  );
}
