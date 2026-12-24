'use client';
import { useEffect, useState } from 'react';
// The real device clock for Alaga. Deliberately separate from the household's simulated `minute` (Araw).
export function useNow(every = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const f = () => setNow(Date.now());
    const id = window.setInterval(f, every); document.addEventListener('visibilitychange', f);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', f); };
  }, [every]);
  return now;
}
export const fmtClock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
