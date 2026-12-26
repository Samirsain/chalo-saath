'use client';
import { useState } from 'react';
import { CITIES, type CityKey } from '@/lib/data';
import { saveCity } from '@/lib/live';
import { cityAt, myPosition } from '@/lib/places';
import { useDemo } from '@/lib/store';
import { Icon } from './icons';

/** Finds the person's city from their phone. Only the city is used; the exact position never leaves the phone. */
export function useMyCity(onCity: (city: CityKey) => void) {
  const [locating, setLocating] = useState(false);
  const [msg, setMsg] = useState('');
  async function locate() {
    setLocating(true); setMsg('');
    try {
      const city = cityAt(await myPosition(false));
      if (city) onCity(city); else setMsg('We aren’t in your area yet. Pick the city where you will go out.');
    } catch (e) { setMsg(`${(e as Error).message} Pick your city instead.`); }
    setLocating(false);
  }
  return { locating, msg, locate };
}

/** Pick the city whose companions you see. It is saved to the account, because the database only sends companions from there. */
export function CityChoice({ onSaved }: { onSaved?: () => void }) {
  const { city } = useDemo();
  const [saving, setSaving] = useState<CityKey>();
  const [err, setErr] = useState('');
  async function pick(to: CityKey) {
    if (to === city) return onSaved?.();
    setSaving(to); setErr('');
    const failed = await saveCity(to);
    setSaving(undefined);
    if (failed) setErr(failed); else onSaved?.();
  }
  const { locating, msg, locate } = useMyCity(to => void pick(to));
  const busy = locating || !!saving;
  return (
    <div>
      <button type="button" className="btn-primary min-h-12 w-full" disabled={busy} onClick={locate}><Icon name="locate" className="size-5" />{locating ? 'Finding your city…' : 'Use my location'}</button>
      <p className="mt-2 text-center text-sm text-muted">We save only your city, never your exact location.</p>
      {(err || msg) && <p role="alert" className="enter mt-3 text-sm text-error">{err || msg}</p>}
      <ul className="mt-4 divide-y divide-rule border-y border-rule" aria-label="Cities">
        {(Object.keys(CITIES) as CityKey[]).map(k => (
          <li key={k}>
            <button type="button" aria-pressed={city === k} disabled={busy} onClick={() => pick(k)} className="flex min-h-13 w-full items-center gap-3 text-left font-semibold text-ink transition-colors duration-(--dur-micro) hover:bg-paper-2 disabled:opacity-55">
              <Icon name="pin" className="size-5 shrink-0 text-teal" /><span className="flex-1">{CITIES[k].name}</span>
              {saving === k ? <span className="text-sm font-normal text-muted">Saving…</span> : city === k ? <Icon name="check" className="size-5 text-teal" /> : CITIES[k].status === 'waitlist' && <span className="text-sm font-normal text-muted">Opening soon</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
