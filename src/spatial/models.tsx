'use client';
import { useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { introClock } from './view';
import * as THREE from 'three';
import type { FurnitureDef } from '@/domain/types';
import { mats, rbox, cyl, sph, torus, plane } from './materials';

// Procedural miniature furniture. Units in props are centimetres; local axes: x width, z depth, front faces +z.
// `at` is [centre x, BOTTOM y, centre z] so parts stack naturally. Geometry and materials are shared and cached.
type V3 = [number, number, number];
const H = (v: number) => v / 100;

export function B({ s, at, m, r = 0.6, rot, cast = true }: { s: V3; at: V3; m: THREE.Material; r?: number; rot?: V3; cast?: boolean }) {
  return <mesh geometry={rbox(s[0], s[1], s[2], r)} material={m} position={[H(at[0]), H(at[1] + s[1] / 2), H(at[2])]} rotation={rot} castShadow={cast} receiveShadow />;
}
export function C({ r, rb, h, at, m, rot, seg = 20 }: { r: number; rb?: number; h: number; at: V3; m: THREE.Material; rot?: V3; seg?: number }) {
  return <mesh geometry={cyl(r, rb ?? r, h, seg)} material={m} position={[H(at[0]), H(at[1] + h / 2), H(at[2])]} rotation={rot} castShadow receiveShadow />;
}
function S({ r, sc = [1, 1, 1], at, m }: { r: number; sc?: V3; at: V3; m: THREE.Material }) {
  return <mesh geometry={sph(r, sc[0], sc[1], sc[2])} material={m} position={[H(at[0]), H(at[1]), H(at[2])]} castShadow receiveShadow />;
}
const legs = (x: number, z: number, h: number, r: number, m: THREE.Material, y = 0) =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b], i) => <C key={i} r={r} h={h} at={[a * x, y, b * z]} m={m} seg={10} />);

export const night = { lamp: 0 };   // read by lamp materials; 0 day .. 1 night (set by the scene)

function Sofa({ w, d }: { w: number; d: number }) {
  const m = mats(), arm = 16, cw = (w - arm * 2) / 3;
  return (
    <group>
      {legs(w / 2 - 10, d / 2 - 8, 8, 2, m.oakDark)}
      <B s={[w, 14, d - 2]} at={[0, 8, 0]} m={m.fabricGreen} r={3} />
      <B s={[w - 2, 58, 17]} at={[0, 8, -d / 2 + 9]} m={m.fabricGreen} r={5} />
      {[0, 1, 2].map((i) => <B key={i} s={[cw - 1.2, 16, d - 24]} at={[-w / 2 + arm + cw * (i + 0.5), 22, 8]} m={m.fabricGreenLight} r={4} />)}
      {[0, 1, 2].map((i) => <B key={i} s={[cw - 2, 34, 12]} at={[-w / 2 + arm + cw * (i + 0.5), 32, -d / 2 + 24]} m={m.fabricGreenLight} r={5} rot={[-0.2, 0, 0]} />)}
      {[-1, 1].map((s) => <B key={s} s={[arm, 34, d - 2]} at={[s * (w / 2 - arm / 2), 8, 0]} m={m.fabricGreen} r={5} />)}
      <B s={[34, 34, 9]} at={[-w / 2 + 38, 38, -d / 2 + 26]} m={m.terracotta} r={4} rot={[-0.3, 0.25, 0.08]} />
      <B s={[30, 30, 8]} at={[w / 2 - 36, 38, -d / 2 + 27]} m={m.honey} r={4} rot={[-0.3, -0.2, -0.06]} />
      <B s={[20, 5, 28]} at={[-w / 2 + 8, 42, 4]} m={m.linen} r={2} />
      <B s={[20, 1.6, 28]} at={[-w / 2 + 8, 47, 4]} m={m.terracotta} r={0.6} />
    </group>
  );
}
function TvUnit({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      {legs(w / 2 - 6, d / 2 - 5, 10, 1.6, m.oakDark)}
      <B s={[w, 38, d]} at={[0, 10, 0]} m={m.oak} r={1.2} />
      <B s={[0.7, 32, 0.6]} at={[0, 13, d / 2]} m={m.oakDark} />
      {[-1, 1].map((s) => <B key={s} s={[1.6, 8, 1.2]} at={[s * 6, 30, d / 2 + 0.4]} m={m.black} />)}
      <B s={[34, 2.5, 18]} at={[0, 48, 0]} m={m.black} />
      <B s={[5, 8, 3]} at={[0, 50, 0]} m={m.black} />
      <B s={[w - 12, 58, 3]} at={[0, 55, -1]} m={m.screen} r={1} />
    </group>
  );
}
function DiningSet({ w, d }: { w: number; d: number }) {
  const m = mats();
  const chairs: { x: number; z: number; s: 1 | -1 }[] = [];
  for (const s of [1, -1] as const) for (const x of [-48, 0, 48]) chairs.push({ x, z: s * 28, s });
  return (
    <group>
      <B s={[w - 6, 4, d - 12]} at={[0, 72, 0]} m={m.oak} r={1.6} />
      <B s={[w - 22, 7, d - 28]} at={[0, 65, 0]} m={m.oakDark} r={1} />
      {legs(w / 2 - 14, d / 2 - 20, 65, 3, m.oak, 0)}
      {chairs.map((c, i) => (
        <group key={i} position={[H(c.x), 0, H(c.z)]} rotation={[0, c.s === 1 ? 0 : Math.PI, 0]}>
          <B s={[38, 4, 38]} at={[0, 43, 0]} m={i % 2 ? m.mist : m.terracotta} r={1.5} />
          {legs(15, 15, 43, 1.5, m.oakDark)}
          <B s={[38, 34, 3.5]} at={[0, 47, 18]} m={m.oakDark} r={1.2} rot={[-0.1, 0, 0]} />
        </group>
      ))}
      <C r={9} rb={6} h={5} at={[0, 76, 0]} m={m.ceramic} />
      {[[-3, 2], [3, 1], [0, -3]].map(([x, z], i) => <S key={i} r={2.6} at={[x, 83, z]} m={m.honey} />)}
    </group>
  );
}
function Fridge({ w, d, h }: { w: number; d: number; h: number }) {
  const m = mats();
  return (
    <group>
      <B s={[w - 2, h - 3, d - 4]} at={[0, 2, -1]} m={m.fridge} r={3} />
      <B s={[w - 2, 0.7, 1]} at={[0, 112, d / 2 - 2.6]} m={m.black} />
      <B s={[2, 24, 2.2]} at={[w / 2 - 9, 118, d / 2 - 1.5]} m={m.steel} />
      <B s={[2, 36, 2.2]} at={[w / 2 - 9, 66, d / 2 - 1.5]} m={m.steel} />
    </group>
  );
}
function Counter({ w, d }: { w: number; d: number }) {
  const m = mats();
  const n = Math.round(w / 45);
  return (
    <group>
      <B s={[w, 8, d - 6]} at={[0, 0, 2]} m={m.black} r={0.4} />
      <B s={[w, 76, d - 4]} at={[0, 8, 0]} m={m.oak} r={0.8} />
      {Array.from({ length: n - 1 }).map((_, i) => <B key={i} s={[0.5, 68, 0.5]} at={[-w / 2 + (w / n) * (i + 1), 12, d / 2 - 1.6]} m={m.oakDark} />)}
      {Array.from({ length: n }).map((_, i) => <B key={i} s={[1.4, 8, 1.4]} at={[-w / 2 + (w / n) * (i + 0.5) + 8, 70, d / 2 - 0.6]} m={m.steel} />)}
      <B s={[w + 1, 3.2, d + 2]} at={[0, 84, 0]} m={m.stone} r={0.5} />
      <B s={[w, 16, 2]} at={[0, 87, -d / 2 + 1]} m={m.stone} r={0.4} />
      <B s={[52, 1, 34]} at={[-58, 87, 3]} m={m.steel} r={0.4} />
      <B s={[40, 0.6, 24]} at={[-58, 87.9, 3]} m={m.black} r={0.3} />
      <C r={1.2} h={22} at={[-58, 87, -d / 2 + 8]} m={m.steel} />
      <B s={[1.8, 1.8, 13]} at={[-58, 107, -d / 2 + 14]} m={m.steel} />
      {[-1, 1].map((s) => <C key={s} r={8.5} h={1} at={[50 + s * 22, 87, 2]} m={m.black} />)}
      <B s={[28, 3, 8]} at={[78, 87, 14]} m={m.ceramic} />
      <C r={3.4} h={12} at={[96, 87, -22]} m={m.ceramic} />
      {[-1, 0, 1].map((i) => <C key={i} r={0.55} h={19 + i * 2} at={[96 + i * 1.6, 90, -22 + i]} m={i === 0 ? m.steel : m.oakDark} seg={6} rot={[0, 0, i * 0.12]} />)}
      <C r={9} rb={7} h={6} at={[-95, 87, -10]} m={m.honey} />
    </group>
  );
}
function Bed({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      {legs(w / 2 - 6, d / 2 - 6, 10, 2.4, m.oakDark)}
      <B s={[w, 14, d]} at={[0, 10, 0]} m={m.oak} r={1.5} />
      <B s={[w - 4, 22, d - 10]} at={[0, 24, 4]} m={m.linen} r={5} />
      <B s={[w + 4, 84, 6]} at={[0, 10, -d / 2 + 3]} m={m.oak} r={1.6} />
      <B s={[w - 2, 5, 118]} at={[0, 45.5, 30]} m={m.terracotta} r={2.4} />
      <B s={[w - 2, 5.5, 20]} at={[0, 45, -26]} m={m.honey} r={2.4} />
      {[-1, 1].map((s) => <B key={s} s={[58, 11, 36]} at={[s * 35, 46, -d / 2 + 32]} m={m.paper} r={4} rot={[-0.12, 0, 0]} />)}
    </group>
  );
}
function Bedside({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      {legs(w / 2 - 3, d / 2 - 3, 10, 1.4, m.oakDark)}
      <B s={[w, 36, d - 2]} at={[0, 10, 0]} m={m.oak} r={1} />
      <B s={[w - 6, 0.6, 0.5]} at={[0, 28, d / 2 - 0.8]} m={m.oakDark} />
      <C r={1.1} h={2} at={[0, 36, d / 2 - 0.4]} m={m.steel} rot={[Math.PI / 2, 0, 0]} />
      <C r={6} h={1.6} at={[-6, 46, -4]} m={m.black} />
      <C r={0.9} h={13} at={[-6, 47, -4]} m={m.steel} />
      <C r={2.7} rb={2.3} h={9} at={[10, 46, 8]} m={m.glass} />
      <C r={2.3} h={5} at={[10, 46.4, 8]} m={m.glass} seg={14} />
      <mesh geometry={cyl(7, 10.5, 15, 20)} material={m.lampShade} position={[H(-6), H(68), H(-4)]} castShadow />
    </group>
  );
}
function Wardrobe({ w, d, h }: { w: number; d: number; h: number }) {
  const m = mats();
  return (
    <group>
      <B s={[w - 4, 6, d - 6]} at={[0, 0, 0]} m={m.oakDark} r={0.4} />
      <B s={[w, h - 8, d]} at={[0, 6, 0]} m={m.oak} r={0.8} />
      <B s={[0.7, h - 20, 0.6]} at={[0, 10, d / 2]} m={m.oakDark} />
      {[-1, 1].map((s) => <B key={s} s={[1.4, 22, 1.6]} at={[s * 5, 90, d / 2 + 0.6]} m={m.steel} />)}
      <B s={[w - 6, 1.5, d - 6]} at={[0, h - 2, 0]} m={m.oakDark} r={0.4} />
    </group>
  );
}
function Fan() {
  const m = mats(), blades = useRef<THREE.Group>(null), { invalidate } = useThree();
  useFrame((_, dt) => { if (!introClock.current || !blades.current) return; blades.current.rotation.z -= dt * 9; invalidate(); });   // turns slowly while the opening plays
  return (
    <group>
      <C r={17} rb={18} h={3} at={[0, 0, 0]} m={m.black} />
      <C r={1.6} h={72} at={[0, 3, 0]} m={m.steel} />
      <C r={6} h={14} at={[0, 92, -2]} m={m.ceramic} rot={[Math.PI / 2, 0, 0]} />
      <mesh geometry={torus(18, 0.7)} material={m.steel} position={[0, H(104), H(7)]} castShadow />
      <mesh geometry={torus(11, 0.5)} material={m.steel} position={[0, H(104), H(7)]} />
      <group ref={blades} position={[0, H(104), H(4)]}>
        {[0, 1, 2].map((i) => <B key={i} s={[6, 16, 0.6]} at={[Math.sin((i * 2 * Math.PI) / 3) * 8, Math.cos((i * 2 * Math.PI) / 3) * 8 - 8, 0]} m={m.ceramic} r={0.2} rot={[0, 0, -(i * 2 * Math.PI) / 3]} />)}
      </group>
    </group>
  );
}
function Plant({ h, w }: { h: number; w: number }) {
  const m = mats(), k = h / 100;
  const leaves = useMemo(() => Array.from({ length: 10 }, (_, i) => {
    const a = i * 2.4 + 0.5, rad = 3 + (i % 3) * 3.5, y = 26 + i * 6.5 * k;
    return { x: Math.cos(a) * rad, z: Math.sin(a) * rad, y, a, big: 1 + (i % 4) * 0.12 };
  }), [k]);
  return (
    <group>
      <C r={w * 0.34} rb={w * 0.26} h={22} at={[0, 0, 0]} m={m.pot} />
      <C r={w * 0.36} h={2.4} at={[0, 20, 0]} m={m.pot} />
      <C r={w * 0.31} h={1} at={[0, 22, 0]} m={m.soil} />
      {leaves.map((l, i) => (
        <group key={i} position={[H(l.x), H(l.y), H(l.z)]} rotation={[0, -l.a, 0.4]}>
          <mesh geometry={sph(1, 11 * l.big * k * 1.6, 0.7, 7 * l.big * k * 1.6)} material={i % 2 ? m.leaf : m.leaf2} position={[H(10 * k), 0, 0]} castShadow />
        </group>
      ))}
      {[0, 1, 2].map((i) => <C key={i} r={0.5} h={26 * k + i * 10} at={[Math.cos(i * 2.1) * 1.6, 22, Math.sin(i * 2.1) * 1.6]} m={m.leaf} seg={6} />)}
    </group>
  );
}
function Slippers() {
  const m = mats();
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} position={[H(s * 7), 0, 0]} rotation={[0, s * 0.12, 0]}>
          <B s={[9, 1.4, 22]} at={[0, 0, 0]} m={m.honey} r={0.6} />
          <B s={[9.4, 1.6, 8]} at={[0, 1.2, -2]} m={m.terracotta} r={0.7} />
        </group>
      ))}
    </group>
  );
}
function Toilet({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      <B s={[w - 4, 40, d - 24]} at={[0, 0, 9]} m={m.ceramic} r={13} />
      <B s={[w - 4, 2.6, d - 26]} at={[0, 40, 9]} m={m.ceramic} r={12} />
      <B s={[w - 4, 38, 16]} at={[0, 30, -d / 2 + 9]} m={m.ceramic} r={2} />
      <C r={2.6} h={1.6} at={[0, 68, -d / 2 + 9]} m={m.steel} />
    </group>
  );
}
function Sink({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      <C r={7} rb={9} h={64} at={[0, 0, -d / 2 + 11]} m={m.ceramic} />
      <B s={[w, 14, d - 2]} at={[0, 66, 1]} m={m.ceramic} r={7} />
      <B s={[w - 14, 1, d - 16]} at={[0, 80.2, 2]} m={m.stone} r={4} />
      <C r={1.2} h={10} at={[0, 80, -d / 2 + 6]} m={m.steel} />
      <B s={[1.8, 1.8, 9]} at={[0, 90, -d / 2 + 10]} m={m.steel} />
    </group>
  );
}
function Shower({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      <B s={[w - 2, 1.2, d - 2]} at={[0, 0, 0]} m={m.mist} r={0.4} />
      <C r={4} h={0.4} at={[0, 1.2, 4]} m={m.steel} />
      <C r={1} h={172} at={[w / 2 - 6, 0, -d / 2 + 6]} m={m.steel} />
      <C r={7} h={1.6} at={[w / 2 - 14, 172, -d / 2 + 6]} m={m.steel} rot={[0.5, 0, 0]} />
      <B s={[10, 1.4, 1.4]} at={[w / 2 - 10, 172, -d / 2 + 6]} m={m.steel} />
      <C r={14} rb={11} h={27} at={[-w / 2 + 16, 1.2, -d / 2 + 16]} m={mats().honey} />
      <C r={5} rb={5} h={8} at={[-w / 2 + 36, 1.2, -d / 2 + 14]} m={mats().honey} />
    </group>
  );
}
function Desk() {
  const m = mats();
  return (
    <group>
      <B s={[120, 3, 60]} at={[0, 72, 0]} m={m.oak} r={1} />
      {legs(54, 26, 72, 2, m.oakDark)}
      <B s={[36, 14, 50]} at={[38, 56, 0]} m={m.oakDark} r={1} />
      <B s={[32, 1.4, 22]} at={[-24, 75, 6]} m={m.black} r={0.5} />
      <B s={[32, 22, 1]} at={[-24, 75, -5]} m={m.black} r={0.4} rot={[-0.25, 0, 0]} />
      <C r={5} h={1.6} at={[46, 75, -18]} m={m.black} />
      <C r={0.8} h={20} at={[46, 76, -18]} m={m.steel} />
    </group>
  );
}
function Console() {
  const m = mats();
  return (
    <group>
      <B s={[80, 3, 28]} at={[0, 74, 0]} m={m.oak} r={1} />
      <B s={[74, 2, 24]} at={[0, 28, 0]} m={m.oak} r={0.8} />
      {legs(36, 11, 74, 1.6, m.oakDark)}
      <C r={4} rb={5} h={16} at={[24, 77, 0]} m={m.terracotta} />
      {[0, 1, 2].map((i) => <C key={i} r={0.3} h={22 + i * 4} at={[24 + (i - 1) * 2, 93, 0]} m={m.leaf} seg={5} />)}
    </group>
  );
}
function Basket({ w, d }: { w: number; d: number }) {
  const m = mats();
  return (
    <group>
      <B s={[w, 38, d]} at={[0, 0, 0]} m={m.basketM} r={7} />
      <B s={[w + 2, 3, d + 2]} at={[0, 37, 0]} m={m.basketM} r={1.4} />
      <S r={1} sc={[18, 6, 14]} at={[0, 41, 0]} m={m.linen} />
    </group>
  );
}
function Rug({ w, d }: { w: number; d: number }) {
  const m = mats();
  return <mesh geometry={plane(w, d)} material={m.rug} position={[0, 0.006, 0]} receiveShadow />;
}

function GenericBox({ w, d, h }: { w: number; d: number; h: number }) {
  const m = mats();
  return <mesh geometry={rbox(w, h, d, 1.2)} material={m.oak} position={[0, H(h / 2), 0]} castShadow receiveShadow />;
}

export function FurnitureModel({ def }: { def: FurnitureDef }) {
  const { kind, w, d, h } = def;
  switch (kind) {
    case 'sofa': return <Sofa w={w} d={d} />;
    case 'tv-unit': return <TvUnit w={w} d={d} />;
    case 'dining-set': return <DiningSet w={w} d={d} />;
    case 'fridge': return <Fridge w={w} d={d} h={h} />;
    case 'counter': return <Counter w={w} d={d} />;
    case 'bed': return <Bed w={w} d={d} />;
    case 'bedside': return <Bedside w={w} d={d} />;
    case 'wardrobe': return <Wardrobe w={w} d={d} h={h} />;
    case 'fan': return <Fan />;
    case 'plant': return <Plant h={h} w={w} />;
    case 'slippers': return <Slippers />;
    case 'toilet': return <Toilet w={w} d={d} />;
    case 'sink': return <Sink w={w} d={d} />;
    case 'shower': return <Shower w={w} d={d} />;
    case 'desk': return <Desk />;
    case 'console': return <Console />;
    case 'basket': return <Basket w={w} d={d} />;
    case 'rug': return <Rug w={w} d={d} />;
    default: return <GenericBox w={w} d={d} h={h} />;      // table, cabinet, chair and any kind without a dedicated model
  }
}

// ------------------------------------------------------------------ Tatay Ernesto and his wheelchair ------------------------------------------------------------------
export interface ChairRefs { root: RefObject<THREE.Group | null>; left: RefObject<THREE.Group | null>; right: RefObject<THREE.Group | null>; casterL?: RefObject<THREE.Group | null>; casterR?: RefObject<THREE.Group | null>; body?: RefObject<THREE.Group | null>; head?: RefObject<THREE.Group | null> }

/** Three distinct, dignified looks for the seated figure. A demonstration household gets its own; any other household is chosen from its id. */
export interface Look { hair: string; shirt: string; collar: string; blanket: string; trousers: string; bun?: boolean; part?: number }
export const LOOKS: Look[] = [
  { hair: '#B9B7B0', shirt: '#3F6B58', collar: '#EDE6D6', blanket: '#C98F6B', trousers: '#2F3E42', part: 1 },                 // Ernesto: silver hair, sage shirt
  { hair: '#3A2C28', shirt: '#B76043', collar: '#F3E7D3', blanket: '#7C9A8C', trousers: '#33423F', bun: true },                 // Elena: dark hair in a bun, terracotta top
  { hair: '#E4E1D8', shirt: '#D4A654', collar: '#FAF6EC', blanket: '#5F8073', trousers: '#40362F', part: -1 },                 // Ramon: white hair, ochre shirt
];
export const lookFor = (id: string): Look => {
  const demo: Record<string, number> = { reyes: 0, santos: 1, delacruz: 2 };
  return LOOKS[id in demo ? demo[id] : [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % LOOKS.length];
};

function Limb({ a, b, r, m }: { a: V3; b: V3; r: number; m: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a).divideScalar(100), vb = new THREE.Vector3(...b).divideScalar(100);
    const dir = vb.clone().sub(va), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { pos: va.add(vb).multiplyScalar(0.5), quat: q, len };
  }, [a, b]);
  return <mesh position={pos} quaternion={quat} geometry={new THREE.CapsuleGeometry(r / 100, Math.max(0.001, len - (2 * r) / 100), 4, 10)} material={m} castShadow />;
}

function Wheel({ r, tube, z, x, y, innerRef, spokes = 10 }: { r: number; tube: number; z: number; x: number; y: number; innerRef?: RefObject<THREE.Group | null>; spokes?: number }) {
  const m = mats();
  return (
    <group position={[H(x), H(y), H(z)]}>
      <group ref={innerRef}>
        <mesh geometry={torus(r, tube, 32)} material={m.black} castShadow />
        {r > 15 && <mesh geometry={torus(r - 5, 0.55, 28)} material={m.steel} position={[0, 0, H(z > 0 ? -2.6 : 2.6)]} />}
        <mesh geometry={cyl(2.4, 2.4, 4.4, 14)} material={m.steel} rotation={[Math.PI / 2, 0, 0]} />
        {Array.from({ length: spokes }).map((_, i) => <mesh key={i} geometry={rbox(r - tube, 0.4, 0.4, 0.1)} material={m.steel} rotation={[0, 0, (i * Math.PI * 2) / spokes]} position={[Math.cos((i * Math.PI * 2) / spokes) * H((r - tube) / 2), Math.sin((i * Math.PI * 2) / spokes) * H((r - tube) / 2), 0]} />)}
      </group>
    </group>
  );
}

/** Original miniature wheelchair with a seated, faceless figure. Local +x is forward, +z is the user's right. Origin = footprint centre on the floor. */
export function WheelchairModel({ refs, look = LOOKS[0] }: { refs: ChairRefs; look?: Look }) {
  const m = mats();
  const tube = m.steel;
  const mt = useMemo(() => {
    const f = (c: string, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    return { hair: f(look.hair), shirt: f(look.shirt), collar: f(look.collar, 0.95), blanket: f(look.blanket, 1), trousers: f(look.trousers) };
  }, [look]);
  return (
    <group ref={refs.root}>
      {/* rear wheels (62 cm), casters, frame */}
      <Wheel r={30} tube={2} x={-10} y={30} z={31} innerRef={refs.right} />
      <Wheel r={30} tube={2} x={-10} y={30} z={-31} innerRef={refs.left} />
      {[1, -1].map((s) => <group key={s}>
        <Wheel r={8} tube={1.6} x={34} y={8} z={s * 25} spokes={5} innerRef={s > 0 ? refs.casterR : refs.casterL} />
        <C r={0.9} h={22} at={[34, 8, s * 25]} m={tube} seg={8} />
        <B s={[56, 2, 2]} at={[8, 50, s * 22]} m={tube} r={0.5} />
        <B s={[4, 24, 2]} at={[-20, 50, s * 22]} m={tube} r={0.5} rot={[0, 0, 0]} />
        <C r={1} h={42} at={[22, 8, s * 22]} m={tube} rot={[0, 0, -0.35]} seg={8} />
        <B s={[20, 2, 14]} at={[44, 12, s * 12]} m={m.black} r={0.8} rot={[0, s * 0.12, 0]} />
        <B s={[30, 2.6, 4.6]} at={[8, 68, s * 23]} m={m.black} r={1} />
        <C r={1} h={18} at={[-2, 50, s * 22]} m={tube} seg={8} />
        <C r={1.1} h={9} at={[-34, 88, s * 22]} m={m.black} rot={[0, 0, Math.PI / 2]} seg={8} />
        <B s={[2.4, 44, 2.4]} at={[-32, 48, s * 22]} m={tube} r={0.6} rot={[0, 0, 0.12]} />
      </group>)}
      <B s={[40, 3.4, 38]} at={[2, 48, 0]} m={m.black} r={1} />
      <B s={[38, 5, 36]} at={[2, 51, 0]} m={m.fabricGreen} r={2} />
      <B s={[3, 38, 42]} at={[-24, 50, 0]} m={m.black} r={1.2} rot={[0, 0, 0.1]} />
      <B s={[3.4, 34, 38]} at={[-22, 54, 0]} m={m.fabricGreen} r={1.6} rot={[0, 0, 0.1]} />
      <B s={[2, 3, 46]} at={[-31, 90, 0]} m={tube} r={0.8} />
      {/* legs and feet (still) */}
      <Limb a={[-8, 62, 0]} b={[24, 58, 8]} r={6.2} m={mt.trousers} />
      <Limb a={[-8, 62, 0]} b={[24, 58, -8]} r={6.2} m={mt.trousers} />
      <Limb a={[26, 56, 8]} b={[40, 20, 11]} r={4.6} m={mt.trousers} />
      <Limb a={[26, 56, -8]} b={[40, 20, -11]} r={4.6} m={mt.trousers} />
      <B s={[11, 3, 7.5]} at={[43, 14, 11]} m={m.black} r={1.4} />
      <B s={[11, 3, 7.5]} at={[43, 14, -11]} m={m.black} r={1.4} />
      {/* lap blanket, folded over the thighs */}
      <B s={[24, 5.4, 31]} at={[13, 63.5, 0]} m={mt.blanket} r={2.2} rot={[0, 0, -0.04]} />
      <B s={[5, 12, 31]} at={[26.5, 57, 0]} m={mt.blanket} r={2} />
      {/* upper body: breathes very gently; the head settles a little behind it */}
      <group ref={refs.body} position={[H(-9), H(62), 0]}>
        <group position={[H(9), H(-62), 0]}>
          <Limb a={[-8, 58, 0]} b={[-10, 90, 0]} r={11.4} m={mt.shirt} />
          <B s={[5, 3, 18]} at={[-8.6, 91.5, 0]} m={mt.collar} r={1.4} />
          <Limb a={[-10, 90, 15]} b={[10, 72, 20]} r={3.8} m={mt.shirt} />
          <Limb a={[-10, 90, -15]} b={[10, 72, -20]} r={3.8} m={mt.shirt} />
          <S r={3.8} at={[12, 71, 20]} m={m.skin} />
          <S r={3.8} at={[12, 71, -20]} m={m.skin} />
          <group ref={refs.head} position={[H(-10), H(92), 0]}>
            <C r={3.4} h={5} at={[0, -1, 0]} m={m.skin} seg={12} />
            <S r={8.6} sc={[1, 1.08, 1]} at={[0.4, 11, 0]} m={m.skin} />
            <S r={1.9} sc={[0.6, 1.3, 0.8]} at={[0.4, 11, 8.6]} m={m.skin} />
            <S r={1.9} sc={[0.6, 1.3, 0.8]} at={[0.4, 11, -8.6]} m={m.skin} />
            <S r={1.5} sc={[1.2, 0.9, 0.9]} at={[8.2, 10, 0]} m={m.skin} />
            <S r={9} sc={[1, 0.64, 1.02]} at={[-1.2, 15.2, 0]} m={mt.hair} />
            {look.part ? <S r={5.2} sc={[1, 0.5, 0.8]} at={[2.6, 16.8, look.part * 3.2]} m={mt.hair} /> : null}
            {look.bun ? <><S r={4.4} at={[-8.6, 16, 0]} m={mt.hair} /><S r={2.2} at={[-8, 12, 0]} m={mt.hair} /></> : <S r={8} sc={[0.8, 0.9, 1]} at={[-6.5, 11.5, 0]} m={mt.hair} />}
          </group>
        </group>
      </group>
    </group>
  );
}
