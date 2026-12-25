'use client';
import { usePrefs } from '@/store/prefs';
import { common } from './common';
import { shell } from './shell';
import { entry } from './entry';
import { profile } from './profile';
import { home } from './home';
import { lakbay } from './lakbay';
import { ayos } from './ayos';
import { araw } from './araw';
import { katuwang } from './katuwang';
import { settings } from './settings';
import { v4Lakbay } from './v4-lakbay';
import { v4Profile } from './v4-profile';
import { v4Day } from './v4-day';
import { v4Space } from './v4-space';
import { v4Home } from './v4-home';
import { v4Ayos } from './v4-ayos';
import { v4Shell } from './v4-shell';
import { v4Gaan } from './v4-gaan';
import { v5 } from './v5';
import { alaga } from './alaga';
import { landing } from './landing';
import { story } from './story';

// Essential-journey localisation: English and Filipino. One dictionary file per feature so features can be written in parallel.
// Rules: user-entered text (names, notes, diagnoses, family notes) is never translated; measurements and numbers are never altered.
export type Lang = 'en' | 'fil';
export type Entry = { en: string; fil: string };
export type Dict = Record<string, Entry>;
export const LANGS: { id: Lang; label: string }[] = [{ id: 'en', label: 'English' }, { id: 'fil', label: 'Filipino' }];

const ALL: Dict = { ...common, ...shell, ...entry, ...profile, ...home, ...lakbay, ...ayos, ...araw, ...katuwang, ...settings, ...v4Shell, ...v4Lakbay, ...v4Profile, ...v4Day, ...v4Space, ...v4Ayos, ...v4Home, ...v4Gaan, ...v5, ...alaga, ...landing, ...story };

export type Vars = Record<string, string | number>;
const fill = (s: string, v?: Vars) => (v ? s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? String(v[k]) : `{${k}}`)) : s);

/** Translate a key for a language. Falls back to English, then to the key itself, so a missing string never blanks the interface. */
export function translate(lang: Lang, key: string, vars?: Vars): string {
  const e = ALL[key];
  return fill(e ? e[lang] || e.en : key, vars);
}
export type T = (key: string, vars?: Vars) => string;

/** React hook: `const t = useT(); t('profile.title')`. Re-renders when the language changes. */
export function useT(): T {
  const lang = usePrefs((s) => s.lang);
  return (key, vars) => translate(lang, key, vars);
}
export const useLang = (): Lang => usePrefs((s) => s.lang);

/** Reflect the language on the document for assistive technology and hyphenation. */
export const htmlLang = (l: Lang) => (l === 'fil' ? 'fil' : 'en');

export const KEYS = ALL;
