// Tiny typed event bus. The tutorial advances on real user actions emitted here.
export type AppEvent =
  | 'camera-moved' | 'room-selected' | 'object-selected' | 'route-run' | 'route-chosen' | 'object-moved' | 'view-changed'
  | 'assigned' | 'requested' | 'shared' | 'role-changed' | 'compare-opened' | 'timeline-moved' | 'summary-opened' | 'measurements-viewed' | 'undo' | 'proposal-added' | 'proposal-applied';
type Fn = (payload?: unknown) => void;
const subs = new Map<AppEvent, Set<Fn>>();
export function on(e: AppEvent, fn: Fn) {
  let s = subs.get(e);
  if (!s) subs.set(e, (s = new Set()));
  s.add(fn);
  return () => { s.delete(fn); };
}
export function emit(e: AppEvent, payload?: unknown) { subs.get(e)?.forEach((f) => f(payload)); }
