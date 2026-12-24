import { describe, it, expect, beforeEach } from 'vitest';

class Mem {
  d = new Map<string, string>();
  get length() { return this.d.size; }
  key(i: number) { return [...this.d.keys()][i] ?? null; }
  getItem(k: string) { return this.d.get(k) ?? null; }
  setItem(k: string, v: string) { this.d.set(k, v); }
  removeItem(k: string) { this.d.delete(k); }
  clear() { this.d.clear(); }
}

describe('versioned, app-specific storage', () => {
  let mem: Mem;
  beforeEach(() => { mem = new Mem(); (globalThis as unknown as { window: unknown }).window = { localStorage: mem }; });
  it('keys carry the habitara:v1 prefix', async () => {
    const s = await import('./storage');
    s.write('role', { a: 1 });
    expect([...mem.d.keys()]).toEqual(['habitara:v1:role']);
    expect(s.read('role', null)).toEqual({ a: 1 });
  });
  it('clearOwn removes only HabiTara keys, can keep preferences, and never calls localStorage.clear()', async () => {
    const s = await import('./storage');
    mem.setItem('someone-elses-key', 'keep me');
    s.write('prefs', { theme: 'evening' }); s.write('ds:demo', { x: 1 }); s.write('role', {});
    let cleared = false; const orig = mem.clear.bind(mem); mem.clear = () => { cleared = true; orig(); };
    s.clearOwn(['prefs']);
    expect([...mem.d.keys()].sort()).toEqual(['habitara:v1:prefs', 'someone-elses-key']);
    expect(cleared).toBe(false);
  });
  it('survives corrupt data', async () => {
    const s = await import('./storage');
    mem.setItem('habitara:v1:role', '{not json');
    expect(s.read('role', 'fallback')).toBe('fallback');
  });
});
