// Application-specific, versioned storage. Never calls localStorage.clear(): only keys with our own prefix are touched.
export const PREFIX = 'habitara:v1:';
export const key = (name: string) => PREFIX + name;

const ok = () => { try { return typeof window !== 'undefined' && !!window.localStorage; } catch { return false; } };

export function read<T>(name: string, fallback: T): T {
  if (!ok()) return fallback;
  try { const raw = window.localStorage.getItem(key(name)); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
export function write(name: string, value: unknown): boolean {
  if (!ok()) return false;
  try { window.localStorage.setItem(key(name), JSON.stringify(value)); return true; } catch { return false; }
}
export function remove(name: string) { if (ok()) try { window.localStorage.removeItem(key(name)); } catch { /* ignore */ } }

export function ownKeys(): string[] {
  if (!ok()) return [];
  const out: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) { const k = window.localStorage.key(i); if (k && k.startsWith(PREFIX)) out.push(k); }
  return out;
}
/** Remove every HabiTara key except those named in `keep` (e.g. appearance + accessibility preferences). */
export function clearOwn(keep: string[] = []) {
  const keepFull = new Set(keep.map(key));
  for (const k of ownKeys()) if (!keepFull.has(k)) try { window.localStorage.removeItem(k); } catch { /* ignore */ }
}
