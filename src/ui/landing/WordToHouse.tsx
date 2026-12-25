'use client';
import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { HOUSE } from '@/domain/house';
import { houseCenter } from '@/spatial/CameraRig';
import { KEYS, SHIFT, apply, mix, poseFor, type Pose } from './poses';

// V7 signature opening, inside the landing page's own scene (no second canvas, no video).
// 0-1.4 s   "Habi Tara" set in Newsreader (italic Tara), built from small architectural pieces, lit and shadowed, seen from the front.
// 1.4-3.5   the pieces lift off the letters left to right and lay themselves along the real wall lines of the Reyes plan;
//           the camera turns from frontal to isometric. Every piece is the same mesh instance from letter to wall: no crossfade.
// 3.4-5.5   (HouseScene `build`) the walls rise from those lines, furniture settles, Ernesto appears.
// 5.5-7     the camera arrives on the landing composition (the same pose the scroll director starts from).
export const OPENING_S = 7;
const WIDTH_M = 9.4, DEPTH = 0.06, STEP_PX = 5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
const ease = (u: number) => { const x = clamp(u); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const H = (cm: number) => cm / 100;

interface Piece { fx: number; fy: number; tx: number; tz: number; rot: number; len: number; t: number; delay: number; tara: boolean }

/** Samples the wordmark from a 2D canvas using the page's own webfont (Landing waits for the font before the opening starts). */
function sampleWord(): { pts: { x: number; y: number; tara: boolean }[]; cell: number } {
  const c = document.createElement('canvas'), W = 1400, Hh = 300; c.width = W; c.height = Hh;
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
  const fam = '"Newsreader Variable", Newsreader, Georgia, serif', size = 220;
  g.font = `400 ${size}px ${fam}`; const habi = g.measureText('Habi').width;
  g.font = `italic 400 ${size}px ${fam}`; const tara = g.measureText('Tara').width;
  const x0 = (W - habi - tara - 10) / 2, base = 225;
  g.font = `400 ${size}px ${fam}`; g.fillText('Habi', x0, base);
  g.font = `italic 400 ${size}px ${fam}`; g.fillText('Tara', x0 + habi + 10, base);
  const img = g.getImageData(0, 0, W, Hh).data, pts: { x: number; y: number; tara: boolean }[] = [];
  const split = x0 + habi + 5, total = habi + tara + 10;
  for (let y = 0; y < Hh; y += STEP_PX) for (let x = 0; x < W; x += STEP_PX) if (img[(y * W + x) * 4 + 3] > 140) pts.push({ x: ((x - x0) / total - 0.5) * WIDTH_M, y: ((base - y) / total) * WIDTH_M, tara: x > split });
  return { pts, cell: (STEP_PX / total) * WIDTH_M };
}

export function WordToHouse({ clock, done }: { clock: MutableRefObject<number | null>; done: boolean }) {
  const { camera, size } = useThree();
  const inst = useRef<THREE.InstancedMesh>(null);
  const { pieces, cell } = useMemo(() => {
    const { pts, cell } = sampleWord(), c = houseCenter();
    // wall lines, walked end to end; the pieces are spread evenly along them
    const walls = HOUSE.walls.map((w) => ({ w, len: Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) }));
    const L = walls.reduce((a, x) => a + x.len, 0), n = pts.length;
    const targets: { x: number; z: number; rot: number; t: number }[] = [];
    for (let i = 0; i < n; i++) {
      let d = ((i + 0.5) / n) * L, k = 0; while (k < walls.length - 1 && d > walls[k].len) { d -= walls[k].len; k++; }
      const { w, len } = walls[k], u = len ? d / len : 0;
      targets.push({ x: H(w.a.x + (w.b.x - w.a.x) * u), z: H(w.a.y + (w.b.y - w.a.y) * u), rot: -Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x), t: H(w.t) });
    }
    // keep the picture coherent: letters left->right map onto wall positions sorted the same way on screen
    const order = pts.map((p, i) => i).sort((a, b) => pts[a].x - pts[b].x || pts[b].y - pts[a].y);
    const tOrder = targets.map((t, i) => i).sort((a, b) => (targets[a].x - targets[a].z * 0.6) - (targets[b].x - targets[b].z * 0.6));
    const segLen = H(L) / Math.max(1, n);
    const pieces: Piece[] = new Array(n);
    order.forEach((pi, k) => {
      const p = pts[pi], t = targets[tOrder[k]];
      pieces[pi] = { fx: c.x + p.x, fy: p.y + 0.15, tx: t.x, tz: t.z, rot: t.rot, len: segLen * 1.15, t: t.t, delay: (k / n) * 0.7, tara: p.tara };
    });
    return { pieces, cell };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }), []);
  useLayoutEffect(() => {
    const m = inst.current; if (!m) return;
    const forest = new THREE.Color('#29483E'), sage = new THREE.Color('#3E6657');
    pieces.forEach((p, i) => m.setColorAt(i, p.tara ? sage : forest));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [pieces]);

  useFrame(() => {
    const t = clock.current, m = inst.current;
    if (t == null || !m) { if (m) m.visible = false; return; }
    const c = houseCenter();
    m.visible = t < 3.8;
    if (m.visible) {
      const fade = t > 3.35 ? 1 - smooth((t - 3.35) / 0.35) : 1;   // the risen walls take over
      pieces.forEach((p, i) => {
        const u = ease((t - 1.4 - p.delay) / 1.35);
        const lift = Math.sin(u * Math.PI) * 0.6;
        dummy.position.set(lerp(p.fx, p.tx, u), lerp(p.fy, 0.03, u) + lift, lerp(c.z + 2.2, p.tz, u));
        dummy.rotation.set(0, lerp(0, p.rot, u), 0);
        dummy.scale.set(lerp(cell * 0.92, p.len, u), Math.max(0.001, lerp(cell * 0.92, 0.05, u) * fade), lerp(DEPTH, p.t, u));
        dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    // camera: frontal on the word -> isometric over the plan -> the landing composition (shared with the scroll director)
    const word: Pose = { az: 0, polar: 1.5, zoom: Math.min(size.width / (WIDTH_M + 1.6), size.height / 3.4) * (1 + 0.04 * smooth(t / 1.4)), tx: c.x, ty: 0.75, tz: c.z + 2.2 };
    const end = poseFor(KEYS[0], size.width, size.height, SHIFT);
    const plan: Pose = { ...end, zoom: end.zoom * 0.92 };
    const k = ease((t - 1.2) / 2.3), settle = smooth((t - 3.8) / 3);
    apply(camera, mix(mix(word, plan, k), end, settle));
  });

  if (done) return null;
  return <instancedMesh ref={inst} args={[geo, mat, pieces.length]} castShadow receiveShadow frustumCulled={false} />;
}
