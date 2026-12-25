import * as THREE from 'three';
import { fitZoom, ISO, houseCenter } from '@/spatial/CameraRig';

// Camera poses for the landing page, shared by the opening (its final frame) and the scroll director, so the hand-off is exact.
// The canvas always fills the viewport; the house sits beside the text by sliding the camera target (no canvas resizing).
export interface Pose { az: number; polar: number; zoom: number; tx: number; ty: number; tz: number }
export interface Key { x?: number; z?: number; f: number; daz?: number; dpolar?: number }   // target in metres (default: house centre), zoom factor, small angle offsets

/** The text column takes the left ~40 % on desktop: shift the composition right by `shift` of the width. */
export function poseFor(k: Key, w: number, h: number, shift: number): Pose {
  const c = houseCenter(), az = ISO.az + (k.daz ?? 0), polar = ISO.polar + (k.dpolar ?? 0);
  const zoom = fitZoom(w * (1 - 2 * shift), h, 'iso') * k.f;
  const px = (shift * w) / zoom;
  const tx = (k.x ?? c.x - 0.5) - Math.cos(az) * px, tz = (k.z ?? c.z) + Math.sin(az) * px;
  return { az, polar, zoom, tx, ty: 0.4, tz };
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: Pose, b: Pose, t: number): Pose => ({ az: lerp(a.az, b.az, t), polar: lerp(a.polar, b.polar, t), zoom: a.zoom * Math.pow(b.zoom / a.zoom, t), tx: lerp(a.tx, b.tx, t), ty: lerp(a.ty, b.ty, t), tz: lerp(a.tz, b.tz, t) });
export function apply(camera: THREE.Camera, p: Pose) {
  const r = 40, sp = Math.sin(p.polar) * r;
  camera.position.set(p.tx + sp * Math.sin(p.az), p.ty + Math.cos(p.polar) * r, p.tz + sp * Math.cos(p.az));
  (camera as THREE.OrthographicCamera).zoom = p.zoom; camera.lookAt(p.tx, p.ty, p.tz); (camera as THREE.OrthographicCamera).updateProjectionMatrix();
}

/** Scroll chapters (in page order): hero, homecoming, the bathroom doorway, living room, bedroom, three homes, the end. */
export const KEYS: Key[] = [
  { f: 1 },
  { f: 1.05, daz: 0.12 },
  { x: 4.7, z: 4.0, f: 1.22, daz: 0.05 },
  { x: 3.9, z: 2.6, f: 1.2, daz: -0.08 },
  { x: 3.0, z: 4.9, f: 1.18, daz: 0.07 },
  { f: 0.9, daz: -0.18 },
  { f: 1 },
];
export const SHIFT = 0.21;
