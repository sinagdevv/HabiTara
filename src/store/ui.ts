'use client';
import { create } from 'zustand';
import { audio } from '@/audio/AudioManager';

export type SheetState = 'collapsed' | 'half' | 'full';
export interface PrimaryAction { label: string; run: () => void; disabled?: boolean; icon?: string }
export type StageMode = 'overview' | 'home' | 'rehearse' | 'day' | 'care' | 'story' | 'clinical' | 'none';

interface UiState {
  mode: StageMode; setMode: (m: StageMode) => void;
  panelOpen: boolean; setPanel: (v: boolean) => void;
  sheet: SheetState; setSheet: (v: SheetState) => void;
  /** The one action a spatial screen wants kept in reach when the phone sheet is collapsed (e.g. Begin / Pause). */
  primary: PrimaryAction | null; setPrimary: (p: PrimaryAction | null) => void;
  compare: boolean; setCompare: (v: boolean) => void;
  showDims: boolean; setDims: (v: boolean) => void;
  showRoute: boolean; setShowRoute: (v: boolean) => void;
  playToken: number; playing: boolean; paused: boolean; play: () => void; arrived: () => void; stopPlay: () => void; pause: (v: boolean) => void;
  intro: 'pending' | 'playing' | 'done'; setIntro: (s: UiState['intro']) => void;
  tourOpen: boolean; setTour: (v: boolean) => void;
  menuOpen: boolean; setMenu: (v: boolean) => void;
  confirm: { title: string; body: string; action: string; run: () => void } | null; ask: (c: UiState['confirm']) => void;
  coarse: boolean;
  /** Alaga: the room of the reminder being looked at, highlighted in the house (real care view; never the simulated day). */
  careRoom: string | null; setCareRoom: (r: string | null) => void;
  presenting: boolean; setPresenting: (v: boolean) => void;
  /** The person whose card is open: 'patient' or a caregiver id. */
  person: string | null; setPerson: (v: string | null) => void;
  /** Story mode: the current stage (1..7), so the house can show only what that stage is about. */
  storyStage: number; setStoryStage: (n: number) => void;
}

export const useUi = create<UiState>((set) => ({
  mode: 'none', setMode: (mode) => set({ mode }),
  panelOpen: true, setPanel: (panelOpen) => set({ panelOpen }),
  sheet: 'half', setSheet: (sheet) => set({ sheet }),
  primary: null, setPrimary: (primary) => set({ primary }),
  compare: false, setCompare: (compare) => set({ compare }),
  showDims: true, setDims: (showDims) => set({ showDims }),
  showRoute: true, setShowRoute: (showRoute) => set({ showRoute }),
  playToken: 0, playing: false, paused: false, play: () => { audio.sfx('start'); set((s) => ({ playToken: s.playToken + 1, playing: true, paused: false })); }, arrived: () => set({ playing: false, paused: false }), stopPlay: () => set({ playing: false, playToken: 0, paused: false }), pause: (paused) => { if (paused) audio.stopRoll(); set({ paused }); },
  intro: 'pending', setIntro: (intro) => set({ intro }),
  tourOpen: false, setTour: (tourOpen) => set({ tourOpen }),
  menuOpen: false, setMenu: (menuOpen) => set({ menuOpen }),
  confirm: null, ask: (confirm) => set({ confirm }),
  coarse: false,
  careRoom: null, setCareRoom: (careRoom) => set({ careRoom }),
  presenting: false, setPresenting: (presenting) => set({ presenting }),
  person: null, setPerson: (person) => set({ person }),
  storyStage: 0, setStoryStage: (storyStage) => set({ storyStage }),
}));
