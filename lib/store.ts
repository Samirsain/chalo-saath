'use client';
// One state object for every screen. lib/live.ts fills it from Supabase and update() sends changes back.
import { useSyncExternalStore } from 'react';
import { guestState, seedState, type State } from './data';

const KEY = 'chalo-saath-demo-v1';
// Only the local design review (NEXT_PUBLIC_REVIEW_DEMO) uses the sample data and keeps it in localStorage.
// The real app starts unknown (ready: false) and lib/live.ts fills it from the session, so no screen ever flashes a sample account.
const review = !!process.env.NEXT_PUBLIC_REVIEW_DEMO;
const sample = (): State => ({ ...seedState(), ready: true });
const serverState = review ? sample() : guestState();
let state: State = serverState;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  if (!review) return;
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? { ...sample(), ...JSON.parse(raw), ready: true } : sample();
  } catch {
    state = sample();
  }
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    state = e.newValue ? { ...sample(), ...JSON.parse(e.newValue) } : sample();
    listeners.forEach(l => l());
  });
}

function getState() {
  load();
  return state;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Change the state. Screens update at once; the promise says whether the database kept it (a refused change is put back). */
export function update(fn: (s: State) => Partial<State>): Promise<boolean> {
  load();
  let saved = Promise.resolve(true);
  const prev = state;
  state = { ...state, ...fn(state) };
  if (state.live) {
    // The database writes the notices; drop the local copies screens add so they don't show twice.
    state = { ...state, messages: state.messages.filter(m => m.from !== 'system' || prev.messages.includes(m)) };
    const next = state;
    saved = import('./live').then(m => m.push(prev, next)).catch(() => { setLocal({ syncError: 'Couldn’t save that. Check your connection and try again.' }); return false; });
  } else if (review) localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach(l => l());
  return saved;
}

/** Set state from the database without sending it back. */
export function setLocal(patch: Partial<State>) {
  load();
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}

export const snapshot = () => getState();

export function useDemo(): State {
  return useSyncExternalStore(subscribe, getState, () => serverState);
}

// Shared clock for render code (React components must not call Date.now() while rendering). Ticks every 30 s.
let now = Date.now();
const ticks = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribeClock(l: () => void) {
  ticks.add(l);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => { now = Date.now(); ticks.forEach(f => f()); }, 30e3);
  }
  return () => {
    ticks.delete(l);
    if (!ticks.size) { clearInterval(timer); timer = undefined; }
  };
}
export const useNow = () => useSyncExternalStore(subscribeClock, () => now, () => now);

export const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
