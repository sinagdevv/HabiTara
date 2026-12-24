import type { PathKey } from '@/domain/types';
import { wrapPi } from '@/domain/geometry';

// Turns the planner's key path into a continuous pose over time. Wheel roll is integrated from distance travelled,
// and from the heading change when turning in place (wheels counter-rotate), so the wheels are never decorative.
export interface Timeline { t: number[]; keys: PathKey[]; cumL: number[]; cumR: number[]; total: number }
export interface Sample { x: number; y: number; h: number; rollL: number; rollR: number; done: boolean }

const TRACK = 62;   // cm between the rear wheels

export function buildTimeline(keys: PathKey[], speed = 90, revSpeed = 55, turnRate = 1.5): Timeline {
  const t = [0], cumL = [0], cumR = [0];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i], d = Math.hypot(b.x - a.x, b.y - a.y), dh = wrapPi(b.h - a.h);
    let dt = 0, l = 0, r = 0;
    if (b.move === 'turn' || (d < 0.01 && Math.abs(dh) > 0.001)) { dt = Math.abs(dh) / turnRate; l = (dh * TRACK) / 2; r = (-dh * TRACK) / 2; }
    else if (b.move === 'rev') { dt = d / revSpeed; l = r = -d; }
    else { dt = d / speed; l = r = d; }
    t.push(t[i - 1] + dt); cumL.push(cumL[i - 1] + l); cumR.push(cumR[i - 1] + r);
  }
  return { t, keys, cumL, cumR, total: t[t.length - 1] };
}

const soft = (u: number) => { const e = u * u * (3 - 2 * u); return 0.45 * u + 0.55 * e; };   // gentle start and stop

export function sample(tl: Timeline, time: number): Sample {
  const { keys, t } = tl;
  if (keys.length === 1 || tl.total <= 0) { const k = keys[0]; return { x: k.x, y: k.y, h: k.h, rollL: 0, rollR: 0, done: true }; }
  const u = Math.max(0, Math.min(1, time / tl.total)), tt = soft(u) * tl.total;
  let i = 1;
  while (i < t.length - 1 && t[i] < tt) i++;
  const a = keys[i - 1], b = keys[i], span = t[i] - t[i - 1], f = span > 0 ? (tt - t[i - 1]) / span : 1;
  const turning = b.move === 'turn' || (Math.hypot(b.x - a.x, b.y - a.y) < 0.01);
  return {
    x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
    h: turning ? a.h + wrapPi(b.h - a.h) * f : a.h,
    rollL: tl.cumL[i - 1] + (tl.cumL[i] - tl.cumL[i - 1]) * f, rollR: tl.cumR[i - 1] + (tl.cumR[i] - tl.cumR[i - 1]) * f,
    done: u >= 1,
  };
}
