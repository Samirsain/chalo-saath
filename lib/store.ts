'use client';
// Prototype "backend": one state object in localStorage, shared across tabs, so customer,
// companion and admin views of the same booking stay in sync.
// Signed in to a real account, lib/live.ts loads the data from Supabase and update() sends changes back.
import { useSyncExternalStore } from 'react';
import { seedState, type State } from './data';
import { push } from './live';

const KEY = 'chalo-saath-demo-v1';
const serverState = seedState();
let state: State = serverState;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? { ...seedState(), ...JSON.parse(raw) } : seedState();
  } catch {
    state = seedState();
  }
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    state = e.newValue ? { ...seedState(), ...JSON.parse(e.newValue) } : seedState();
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

export function update(fn: (s: State) => Partial<State>) {
  load();
  const prev = state;
  state = { ...state, ...fn(state) };
  if (state.live) {
    // The database writes the notices; drop the local copies screens add so they don't show twice.
    state = { ...state, messages: state.messages.filter(m => m.from !== 'system' || prev.messages.includes(m)) };
    void push(prev, state);
  } else localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach(l => l());
}

/** Set state from the database without sending it back. */
export function setLocal(patch: Partial<State>) {
  load();
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}

export const snapshot = () => getState();

export function resetDemo() {
  localStorage.removeItem(KEY);
  state = seedState();
  listeners.forEach(l => l());
}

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
