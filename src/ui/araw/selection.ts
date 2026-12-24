'use client';
import { create } from 'zustand';
import { tasksAt } from '@/domain/schedule';
import type { Model } from '../useModel';

/** Which activity is emphasised when several happen at the same time. Cleared when the clock is scrubbed. */
export const useDaySel = create<{ id: string | null; set: (id: string | null) => void }>((set) => ({ id: null, set: (id) => set({ id }) }));

/** The activity the card and timeline describe: the picked one while it is still on, otherwise what is happening now, otherwise what is next. */
export function useSelectedTask(m: Model) {
  const id = useDaySel((s) => s.id);
  const hit = id ? tasksAt(m.h.tasks, m.h.minute).find((t) => t.id === id) : undefined;
  return hit ?? m.now ?? m.next;
}
