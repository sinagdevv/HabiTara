'use client';
import { create } from 'zustand';
import { read, write } from './storage';

export interface Prefs {
  theme: 'light' | 'evening';
  textScale: 100 | 112 | 125;
  contrast: 'standard' | 'high';
  motion: 'system' | 'reduce' | 'full';
  units: 'cm' | 'in';
  cutaway: 'auto' | 'down' | 'up';
  quality: 'auto' | 'low' | 'balanced' | 'high';
  shadows: boolean;
  cinematic: boolean;
  roomLabels: boolean;
  introSeen: boolean;
  sound: boolean;
  lang: 'en' | 'fil';
  lite: boolean;               // Gaan: 2D-first lightweight mode
  vMaster: number; vUi: number; vMusic: number; vEnv: number;
  alagaSound: boolean; alagaNotify: boolean;
  objectivesHidden: boolean;                   // the guided preparation steps were skipped   // real care reminders: independent of the app's sound setting
}
export const DEFAULT_PREFS: Prefs = { theme: 'light', textScale: 100, contrast: 'standard', motion: 'system', units: 'cm', cutaway: 'auto', quality: 'auto', shadows: true, cinematic: true, roomLabels: false, introSeen: false, sound: false, lang: 'en', lite: false, vMaster: 0.8, vUi: 0.7, vMusic: 0.7, vEnv: 0.6, alagaSound: true, alagaNotify: false, objectivesHidden: false };

interface PrefState extends Prefs { ready: boolean; load: () => void; set: (p: Partial<Prefs>) => void; replayIntro: boolean; setReplay: (v: boolean) => void }

export const usePrefs = create<PrefState>((set, get) => ({
  ...DEFAULT_PREFS, ready: false, replayIntro: false,
  load: () => set({ ...DEFAULT_PREFS, ...read<Partial<Prefs>>('prefs', {}), ready: true }),
  set: (p) => { set(p); const { ready: _r, load: _l, set: _s, replayIntro: _x, setReplay: _y, ...rest } = get(); write('prefs', rest); },
  setReplay: (replayIntro) => set({ replayIntro }),
}));

/** True when motion should be minimal: the user's explicit choice, else the operating system setting. */
export function reducedMotion(p: Pick<Prefs, 'motion'>): boolean {
  if (p.motion === 'reduce') return true;
  if (p.motion === 'full') return false;
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}
export const useReducedMotion = () => { const m = usePrefs((s) => s.motion); return reducedMotion({ motion: m }); };

export const fmtLen = (cm: number, units: 'cm' | 'in') =>
  units === 'cm' ? `${Math.round(cm * 10) / 10} cm` : `${Math.round((cm / 2.54) * 10) / 10} in`;
