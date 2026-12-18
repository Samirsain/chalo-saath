'use client';
import { useCallback, useEffect, useState } from 'react';

// What was loaded last, so going back to a screen shows it at once while it refreshes. Signing out reloads the page, which empties it.
const cache = new Map<string, unknown>();
/** Fill in what is already known, so the next screen can start with it. */
export const seed = (key: string, data: unknown) => { if (!cache.has(key)) cache.set(key, data); };

/** Load something with the signed-in person's access. `ask` must be a function that stays the same between renders. */
export function useLoad<T>(key: string, ask: (key: string) => Promise<T>): { data?: T; failed: boolean; retry: () => void } {
  const [state, setState] = useState<{ data?: T; failed: boolean }>(() => ({ data: cache.get(key) as T | undefined, failed: false }));
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let gone = false;
    ask(key).then(
      data => { cache.set(key, data); if (!gone) setState({ data, failed: false }); },
      () => { if (!gone) setState(s => ({ ...s, failed: s.data === undefined })); }, // an older copy on screen is better than an error
    );
    return () => { gone = true; };
  }, [key, ask, turn]);
  return { ...state, retry: useCallback(() => { setState({ failed: false }); setTurn(t => t + 1); }, []) };
}
