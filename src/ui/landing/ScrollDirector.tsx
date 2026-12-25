'use client';
import { useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { KEYS, SHIFT, apply, mix, poseFor, type Pose } from './poses';

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Drives the landing camera from scroll progress (a ref written by a passive scroll listener; no React re-render per scroll).
 *  The pose follows the target with a short critically-damped lag, so trackpad, wheel and fast scrolls all stay smooth and reversible. */
export function ScrollDirector({ progress, reduced }: { progress: MutableRefObject<number>; reduced: boolean }) {
  const { camera, size, invalidate } = useThree();
  const cur = useRef<Pose | null>(null);
  useFrame((_, dt) => {
    const p = Math.max(0, Math.min(KEYS.length - 1, progress.current));
    const i = Math.min(KEYS.length - 2, Math.floor(p)), u = smooth(p - i);
    const target = mix(poseFor(KEYS[i], size.width, size.height, SHIFT), poseFor(KEYS[i + 1], size.width, size.height, SHIFT), u);
    const c = cur.current;
    if (!c || reduced) { cur.current = target; apply(camera, target); return; }
    const k = 1 - Math.exp(-dt * 7);                     // ~150 ms settle; frame-rate independent
    const next = mix(c, target, k);
    const moving = Math.abs(next.tx - target.tx) + Math.abs(next.tz - target.tz) + Math.abs(next.zoom / target.zoom - 1) + Math.abs(next.az - target.az) > 1e-4;
    cur.current = moving ? next : target;
    apply(camera, cur.current);
    if (moving) invalidate();
  });
  return null;
}
