/// <reference lib="webworker" />
import { compareLayouts, searchArrangements, type SearchInput } from '@/domain/proposals';
import type { Layout } from '@/domain/types';

type Msg =
  | { type: 'search'; input: SearchInput; budget?: number }
  | { type: 'compare'; input: SearchInput; layout: Layout };

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === 'search') {
    let n = 0;
    const result = searchArrangements(m.input, { budget: m.budget, trace: () => { n++; if (n % 3 === 0) self.postMessage({ type: 'progress', n }); } });
    self.postMessage({ type: 'done', result });
  } else {
    self.postMessage({ type: 'done', result: compareLayouts(m.input, m.layout) });
  }
};
