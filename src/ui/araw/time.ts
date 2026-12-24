export const toHM = (min: number): string => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const fromHM = (s: string): number | null => { const m = /^(\d{1,2}):(\d{2})$/.exec(s); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
/** Minutes from `a` to `b` going forward, so 22:00 to 06:00 is 480. Equal times mean nothing (0). */
export const spanBetween = (a: number, b: number): number => (((b - a) % 1440) + 1440) % 1440;
/** "8 AM" / "12 PM" for an axis label. */
export const hourLabel = (min: number): string => { const h = Math.floor((((min % 1440) + 1440) % 1440) / 60); return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`; };
