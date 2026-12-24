'use client';
import { compareLayouts, searchArrangements, type Comparison, type SearchInput, type SearchResult } from '@/domain/proposals';
import type { Layout } from '@/domain/types';

// The arrangement search and the layout comparison are slow (the planner runs once per candidate), so they run in a Web Worker.
// A job can be cancelled; progress counts the candidate positions actually evaluated. Without Worker support the same
// functions run on the main thread with a smaller budget, and the result says so.
export interface Job<T> { promise: Promise<T | null>; cancel: () => void }
export const SEARCH_BUDGET = 220;
export const FALLBACK_BUDGET = 40;

function start<T>(msg: object, fallback: () => T, onProgress?: (n: number) => void): Job<T> {
  let w: Worker | null = null, cancelled = false, finish: (v: T | null) => void = () => {};
  const promise = new Promise<T | null>((resolve) => {
    finish = resolve;
    try {
      w = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ type: 'progress'; n: number } | { type: 'done'; result: T }>) => {
        if (e.data.type === 'progress') onProgress?.(e.data.n);
        else { w?.terminate(); w = null; resolve(e.data.result); }
      };
      w.onerror = () => { w?.terminate(); w = null; if (!cancelled) setTimeout(() => resolve(fallback()), 0); else resolve(null); };
      w.postMessage(msg);
    } catch { setTimeout(() => resolve(cancelled ? null : fallback()), 0); }
  });
  return { promise, cancel: () => { cancelled = true; w?.terminate(); w = null; finish(null); } };
}

export function runSearch(input: SearchInput, onProgress?: (n: number) => void): Job<SearchResult & { usedWorker: boolean }> {
  let fell = false;
  const j = start<SearchResult>({ type: 'search', input, budget: SEARCH_BUDGET }, () => { fell = true; return searchArrangements(input, { budget: FALLBACK_BUDGET }); }, onProgress);
  return { cancel: j.cancel, promise: j.promise.then((r) => (r ? { ...r, usedWorker: !fell } : null)) };
}

export function runCompare(input: SearchInput, layout: Layout): Job<Comparison> {
  return start<Comparison>({ type: 'compare', input, layout }, () => compareLayouts(input, layout));
}
