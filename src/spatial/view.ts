'use client';
import { create } from 'zustand';
import type { Placement, RoomId } from '@/domain/types';

export type ViewCmd =
  | { kind: 'iso' } | { kind: 'top' } | { kind: 'reset' }
  | { kind: 'room'; room: RoomId } | { kind: 'point'; x: number; y: number; span: number }
  | { kind: 'zoom'; factor: number } | { kind: 'rotate'; dAz: number; dPolar: number } | { kind: 'pan'; dx: number; dz: number }
  | { kind: 'wide' };

interface ViewState {
  seq: number; cmd: ViewCmd | null;
  send: (c: ViewCmd) => void;
  hover: string | null; setHover: (id: string | null) => void;
  /** The selected doorway (Tahanan). Rooms and furniture live in the household; a doorway is view state. */
  door: string | null; setDoor: (id: string | null) => void;
  /** Live furniture drag (not committed). */
  drag: { id: string; at: Placement; valid: boolean; reason?: string } | null;
  setDrag: (d: ViewState['drag']) => void;
  webgl: 'ok' | 'lost' | 'unavailable'; setWebgl: (w: ViewState['webgl']) => void;
  fps: number; setFps: (n: number) => void;
  /** Linked camera for before/after viewers. */
  link: { az: number; polar: number; zoom: number; tx: number; tz: number; from: string; n: number } | null; setLink: (l: NonNullable<ViewState['link']>) => void;
  introT: number; setIntroT: (t: number) => void;
  introReady: boolean; setIntroReady: (v: boolean) => void;
  introShift: number; setIntroShift: (n: number) => void;
  /** Which layout Lakbay rehearses: the household's current one, the original recorded one, or a proposal id. Never changes the real layout. */
  layoutChoice: string; setLayoutChoice: (c: string) => void;
}

export const useView = create<ViewState>((set) => ({
  seq: 0, cmd: null, send: (c) => set((s) => ({ seq: s.seq + 1, cmd: c })),
  hover: null, setHover: (hover) => set({ hover }),
  door: null, setDoor: (door) => set({ door }),
  drag: null, setDrag: (drag) => set({ drag }),
  webgl: 'ok', setWebgl: (webgl) => set({ webgl }),
  fps: 60, setFps: (fps) => set({ fps }),
  link: null, setLink: (link) => set({ link }),
  introT: -1, setIntroT: (introT) => set({ introT }),
  introReady: false, setIntroReady: (introReady) => set({ introReady }),
  introShift: 0, setIntroShift: (introShift) => set({ introShift }),
  layoutChoice: 'current', setLayoutChoice: (layoutChoice) => set({ layoutChoice }),
}));

/** Mutable clock the opening film writes to every frame; the scene reads it without re-rendering React. */
export const introClock: { current: { t: number; mode: 'film' | 'still'; card: number } | null } = { current: null };

/** The wheelchair's current world position (metres) while it travels; the camera may follow it gently. */
export const follow: { active: boolean; x: number; z: number } = { active: false, x: 0, z: 0 };
