'use client';
// Prototype "backend": one state object in localStorage, shared across tabs, so customer,
// companion and admin views of the same booking stay in sync.
// ponytail: replace with Postgres + Server Actions when the real backend starts.
import { useSyncExternalStore } from 'react';
import { seedState, type State } from './data';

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
  state = { ...state, ...fn(state) };
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach(l => l());
}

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
