// Time of day -> sun, sky and interior lighting. Deterministic; minute = minutes after midnight.
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixHex = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
};

export interface Lighting { sun: [number, number, number]; sunI: number; sunColor: string; hemiI: number; hemiSky: string; hemiGround: string; fillI: number; night: number; skyCss: string; label: string }

export function lighting(minute: number): Lighting {
  const h = minute / 60;
  const f = clamp((h - 6) / 12.4);                    // daylight window 6:00 - 18:24
  const elev = Math.sin(f * Math.PI);
  const day = smooth(0.0, 0.32, elev);
  const night = 1 - smooth(0.0, 0.2, elev);
  const warm = 1 - smooth(0.05, 0.55, elev);          // low sun = warm
  const sx = Math.cos(f * Math.PI) * 9.5, sy = 2.2 + elev * 9, sz = 5.5 + (1 - elev) * 1.5;
  const skyDay = mixHex('#F7F5F0', '#F7F5F0', 0), dawn = '#F4E2CF', dusk = '#EAC7AE', dark = '#1B2A2E';
  const sky = night > 0.6 ? mixHex(dusk, dark, (night - 0.6) / 0.4) : mixHex(skyDay, h < 12 ? dawn : dusk, warm);
  return {
    sun: [sx, sy, sz], sunI: 2.7 * day, sunColor: mixHex('#FFF4DF', '#FFB066', warm),
    hemiI: 0.34 + 0.62 * day, hemiSky: mixHex('#7F95A8', '#FFF3E0', day), hemiGround: mixHex('#2A3236', '#B6A48C', day),
    fillI: 0.12 + 0.34 * day, night, skyCss: sky,
    label: h < 5.5 ? 'Night' : h < 7.5 ? 'Early morning' : h < 11.5 ? 'Morning' : h < 13.5 ? 'Midday' : h < 16.5 ? 'Afternoon' : h < 18.5 ? 'Evening' : 'Night',
  };
}
export const AFTERNOON = 15 * 60 + 20;
