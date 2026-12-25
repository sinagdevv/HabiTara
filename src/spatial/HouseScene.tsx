'use client';
import { memo, useEffect, useMemo, useRef, useState, type ComponentProps, type MutableRefObject, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line as DreiLine } from '@react-three/drei';
import { LabelProjector, type Label } from './labels';
import type { Assumptions, Layout, Obstruction, Placement, Pose, PathKey, RoomId, RouteResult, Structural, Wheelchair } from '@/domain/types';
import { useHouse } from '@/store/useHouse';
import { useApp } from '@/store/app';
import { houseCenter } from './CameraRig';
import { HOUSE, effectiveLayout, effectiveOpeningWidth, isVisible, roomById, openingById } from '@/domain/house';
import { rad } from '@/domain/geometry';
import { wallInfo, type WallPiece } from '@/domain/walls';
import type { PlacementCheck } from '@/domain/obstacles';
import { FurnitureModel, WheelchairModel, lookFor, type ChairRefs } from './models';
import { P, floorMat, mats, plane, rbox } from './materials';
import { lighting, AFTERNOON } from './light';
import { buildTimeline, sample, type Timeline } from './chairPlayer';
import { CameraRig, fitZoom, ISO } from './CameraRig';
import { useView, introClock, follow } from './view';
import { audio } from '@/audio/AudioManager';
import { uniqueMeasurements } from './measureLabels';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';

/** drei's Line disposes its shared material whenever `points` changes identity, which forces a shader recompile. Inline arrays change identity on every parent render, so the points are compared by value. */
const Line = (props: ComponentProps<typeof DreiLine>) => {
  const key = JSON.stringify(props.points);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const points = useMemo(() => props.points, [key]);
  return <DreiLine {...props} points={points} />;
};

const H = (v: number) => v / 100;
/** A measurement arrow lying on the floor: a line with an upright tick at each end. Points are in metres. */
function DimLine({ a, b, color = P.terracotta }: { a: [number, number, number]; b: [number, number, number]; color?: string }) {
  return (
    <group>
      <Line points={[a, b]} color={color} lineWidth={3.2} />
      {[a, b].map((p, i) => <mesh key={i} position={[p[0], p[1] + 0.12, p[2]]}><cylinderGeometry args={[0.014, 0.014, 0.24, 8]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>)}
    </group>
  );
}
const unit = new THREE.BoxGeometry(1, 1, 1);

export interface IntroState { t: number; mode: 'film' | 'still'; card: number }
export interface Marker { x: number; y: number; label: string; color: string; id?: string }

export interface SceneProps {
  id: string; interactive: boolean; linked?: boolean; initialView?: 'iso' | 'top' | 'wide';
  layout: Layout; structural: Structural; assumptions: Assumptions; chair: Wheelchair;
  selectedRoom: RoomId | null; selectedObject: string | null;
  onRoom?: (r: RoomId | null) => void; onObject?: (id: string | null) => void;
  checkMove?: (id: string, p: Placement) => PlacementCheck; onMove?: (id: string, p: Placement) => void; onInvalid?: (reason: string) => void;
  route?: RouteResult | null; showRoute?: boolean; showDims?: boolean;
  playToken?: number; chairSpeed?: number; audible?: boolean; paused?: boolean; follow?: boolean; reduced?: boolean; onArrive?: () => void; rest?: Pose | null; restLabel?: string;
  minute?: number; useTime?: boolean; labels?: boolean; units?: 'cm' | 'in'; lowInterior?: boolean; cutaway?: 'auto' | 'down' | 'up';
  highlightRooms?: RoomId[]; markers?: Marker[];
  /** Tahanan editing: selected doorway, room dimensions, movement handles, and only the gaps that belong to the selection. */
  edit?: boolean; selectedDoor?: string | null; onDoor?: (id: string | null) => void; onPerson?: (id: string) => void; gaps?: Obstruction[]; onNudge?: (id: string, dx: number, dy: number) => void;
  /** V6 opening: seconds into the build-up (walls rise, furniture settles), or null once the house is complete. */
  build?: MutableRefObject<number | null>; held?: boolean; extra?: ReactNode;
  intro?: MutableRefObject<IntroState | null>; quality?: 'high' | 'low'; shadows?: boolean; viewShift?: number; drift?: boolean; ghosts?: { id: string; x: number; y: number; rot: number }[];
}

// ------------------------------------------------------------------------------------------------ walls
function WallMesh({ p, t, m, lift }: { p: WallPiece; t: number; m: THREE.Material[]; lift: number }) {
  return <mesh geometry={unit} material={m} scale={[H(p.x1 - p.x0), H(p.y1 - p.y0) - lift, H(t)]} position={[H((p.x0 + p.x1) / 2), H(p.y0 + (p.y1 - p.y0) / 2) - lift / 2, 0]} castShadow receiveShadow />;
}

const Walls = memo(function Walls({ structural, reg, house, interactive, selectedDoor, onDoor }: { structural: Structural; reg: MutableRefObject<Map<string, THREE.Group>>; house: typeof HOUSE; interactive?: boolean; selectedDoor?: string | null; onDoor?: (id: string | null) => void }) {
  const m = mats();
  const info = useMemo(() => house.walls.map((w) => { const i = wallInfo(w, structural); return { w, ...i }; }), [structural, house]);
  return (
    <>
      {info.map(({ w, ang, pieces, ops, solids }, wi) => {
        const lift = wi * 0.0004;      // avoids coplanar cap shimmer where walls meet
        return (
          <group key={w.id} position={[H(w.a.x), 0, H(w.a.y)]} rotation={[0, -ang, 0]}>
            <group ref={(g) => { if (g) reg.current.set(w.id, g); else reg.current.delete(w.id); }}>
              {pieces.map((p, i) => <WallMesh key={i} p={p} t={w.t} m={m.wallBox} lift={lift} />)}
              {ops.map(({ o, w: ow }) => o.kind === 'window' ? <Window key={o.id} at={o.at} w={ow} sill={o.sill} h={o.height} t={w.t} /> : o.kind === 'door' ? <DoorLeaf key={o.id} at={o.at} w={ow} h={o.height} t={w.t} swing={o.swing!} onPick={interactive ? () => onDoor?.(o.id) : undefined} /> : null)}
              {solids.map((p, i) => <WallAO key={i} p={p} t={w.t} />)}
            </group>
            {ops.filter(({ o }) => o.kind !== 'window').map(({ o, w: ow }) => <DoorSpot key={o.id} at={o.at} w={ow} t={w.t} selected={selectedDoor === o.id} interactive={!!interactive} onPick={() => onDoor?.(o.id)} />)}
          </group>
        );
      })}
    </>
  );
});

function Window({ at, w, sill, h, t }: { at: number; w: number; sill: number; h: number; t: number }) {
  const m = mats();
  return (
    <group position={[H(at), H(sill), 0]}>
      <mesh geometry={plane(w, 1)} material={m.glass} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, h]} position={[0, H(h / 2), 0]} />
      {[[0, 0, w, 3], [0, h - 3, w, 3]].map(([x, y, ww, hh], i) => <mesh key={i} geometry={rbox(ww, hh, t + 1, 0.3)} material={m.oakLight} position={[H(x), H(y + hh / 2), 0]} />)}
      {[-1, 1].map((s) => <mesh key={s} geometry={rbox(3, h, t + 1, 0.3)} material={m.oakLight} position={[H(s * (w / 2 - 1.5)), H(h / 2), 0]} />)}
      <mesh geometry={rbox(2, h, t + 0.6, 0.3)} material={m.oakLight} position={[0, H(h / 2), 0]} />
      <mesh geometry={rbox(w + 8, 2.6, t + 6, 0.5)} material={m.stone} position={[0, H(-1.3), 0]} castShadow />
    </group>
  );
}
/** The threshold of a doorway: an easy floor target to pick it, and, when selected, the recorded opening drawn jamb to jamb. */
function DoorSpot({ at, w, t, selected, interactive, onPick }: { at: number; w: number; t: number; selected: boolean; interactive: boolean; onPick: () => void }) {
  return (
    <group position={[H(at), 0, 0]}>
      {interactive && <mesh position={[0, 0.02, 0]} onClick={(e) => { e.stopPropagation(); onPick(); }} renderOrder={3}>
        <boxGeometry args={[H(w), 0.04, H(t + 34)]} /><meshBasicMaterial color={P.terracotta} transparent opacity={selected ? 0.3 : 0} depthWrite={false} toneMapped={false} />
      </mesh>}
      {selected && <group position={[0, 0, H(t / 2 + 18)]}><DimLine a={[-H(w / 2), 0.05, 0]} b={[H(w / 2), 0.05, 0]} /></group>}
    </group>
  );
}
function DoorLeaf({ at, w, h, t, swing, onPick }: { at: number; w: number; h: number; t: number; swing: { hinge: 'a' | 'b'; into: 1 | -1 }; onPick?: () => void }) {
  const m = mats();
  const dirx = swing.hinge === 'a' ? 1 : -1, hx = at - dirx * (w / 2), ang = -swing.into * dirx * rad(84);
  return (
    <group onClick={onPick ? (e) => { e.stopPropagation(); onPick(); } : undefined}>
      {[-1, 1].map((s) => <mesh key={s} geometry={rbox(4, h, t + 1.4, 0.3)} material={m.oak} position={[H(at + s * (w / 2 + 2)), H(h / 2), 0]} castShadow />)}
      <mesh geometry={rbox(w + 8, 4, t + 1.4, 0.3)} material={m.oak} position={[H(at), H(h + 2), 0]} />
      <group position={[H(hx), 0, 0]} rotation={[0, ang, 0]}>
        <mesh geometry={rbox(w - 1, h - 2, 3.6, 0.5)} material={m.oak} position={[H((dirx * w) / 2), H(h / 2), 0]} castShadow receiveShadow />
        <mesh geometry={rbox(w - 14, h - 22, 0.8, 0.3)} material={m.oakDark} position={[H((dirx * w) / 2), H(h / 2 + 4), H(1.9)]} />
        <mesh geometry={rbox(2, 2, 6, 0.3)} material={m.steel} position={[H(dirx * (w - 6)), H(100), 0]} />
      </group>
    </group>
  );
}
function WallAO({ p, t }: { p: WallPiece; t: number }) {
  const m = mats(), len = p.x1 - p.x0;
  if (len < 20) return null;
  return (
    <>
      <mesh geometry={plane(len, 16)} material={m.edge} position={[H((p.x0 + p.x1) / 2), 0.0025, H(t / 2 + 8)]} />
      <mesh geometry={plane(len, 16)} material={m.edge} position={[H((p.x0 + p.x1) / 2), 0.0025, H(-t / 2 - 8)]} rotation={[0, Math.PI, 0]} />
    </>
  );
}

// ------------------------------------------------------------------------------------------------ floors, ground, decor
function Ground({ structural }: { structural: Structural }) {
  const m = mats(), b = HOUSE.bounds, w = b.x1 - b.x0, d = b.y1 - b.y0, st = HOUSE.step;
  const sh = structural.stepHeight ?? st?.height ?? 0;
  return (
    <group>
      <mesh geometry={unit} material={[m.plinth, m.plinth, m.ground, m.plinth, m.plinth, m.plinth]} scale={[H(w), 0.16, H(d)]} position={[H(b.x0 + w / 2), -0.08 - 0.004, H(b.y0 + d / 2)]} receiveShadow castShadow />
      {st && <mesh geometry={rbox(Math.max(st.w, st.d) * 2.4, 1.2, Math.min(st.w, st.d) > 60 ? Math.min(st.w, st.d) + 6 : 96, 0.4)} material={m.concrete} position={[H(st.x + st.w / 2 + (st.w < st.d ? -st.w * 1.2 : 0)), 0.006, H(st.y + st.d / 2 + (st.w < st.d ? 0 : st.d * 1.2))]} receiveShadow />}
      {st && sh > 0.2 && <mesh geometry={rbox(st.w, sh, st.d, 0.6)} material={m.concrete} position={[H(st.x + st.w / 2), H(sh / 2), H(st.y + st.d / 2)]} castShadow receiveShadow />}
    </group>
  );
}

function Floors({ onRoom, onHover, highlight, selected, interactive }: { onRoom?: (r: RoomId) => void; onHover: (r: RoomId | null) => void; highlight: RoomId[]; selected: RoomId | null; interactive: boolean }) {
  return (
    <>
      {HOUSE.rooms.map((r) => {
        const sel = r.id === selected, hl = highlight.includes(r.id);
        return (
          <group key={r.id}>
            <mesh geometry={plane(r.w, r.h)} material={floorMat(r.floor, r.w, r.h)} position={[H(r.x + r.w / 2), 0.0015, H(r.y + r.h / 2)]} receiveShadow
              onClick={interactive ? (e) => { e.stopPropagation(); onRoom?.(r.id); } : undefined}
              onPointerOver={interactive ? (e) => { e.stopPropagation(); onHover(r.id); } : undefined}
              onPointerOut={interactive ? () => onHover(null) : undefined} />
            {(sel || hl) && <mesh geometry={plane(r.w, r.h)} position={[H(r.x + r.w / 2), 0.0075, H(r.y + r.h / 2)]} renderOrder={2}>
              <meshBasicMaterial color={P.honey} transparent opacity={sel ? 0.26 : 0.2} depthWrite={false} toneMapped={false} />
            </mesh>}
            {sel && <Line points={[[H(r.x + 3), 0.012, H(r.y + 3)], [H(r.x + r.w - 3), 0.012, H(r.y + 3)], [H(r.x + r.w - 3), 0.012, H(r.y + r.h - 3)], [H(r.x + 3), 0.012, H(r.y + r.h - 3)], [H(r.x + 3), 0.012, H(r.y + 3)]]} color={P.honey} lineWidth={2.4} />}
          </group>
        );
      })}
    </>
  );
}

function Frame({ x, y, w, h, rotY, z = 150, art }: { x: number; y: number; w: number; h: number; rotY: number; z?: number; art: string }) {
  const m = mats();
  return (
    <group position={[H(x), H(z), H(y)]} rotation={[0, rotY, 0]}>
      <mesh geometry={rbox(w, h, 2.2, 0.4)} material={m.frame} castShadow />
      <mesh geometry={plane(w - 5, h - 5)} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, H(1.15)]}>
        <meshStandardMaterial color={art} roughness={0.95} />
      </mesh>
      <mesh geometry={plane((w - 5) * 0.5, (h - 5) * 0.4)} rotation={[Math.PI / 2, 0, 0]} position={[H((w - 5) * 0.12), H(-(h - 5) * 0.1), H(1.25)]}>
        <meshStandardMaterial color={P.porcelain} roughness={0.95} />
      </mesh>
    </group>
  );
}
function Calendar({ x, y }: { x: number; y: number }) {
  const m = mats();
  return (
    <group position={[H(x), H(150), H(y)]}>
      <mesh geometry={rbox(20, 28, 1.2, 0.3)} material={m.paper} castShadow />
      <mesh geometry={rbox(20, 6.5, 1.4, 0.3)} material={m.terracotta} position={[0, H(10.7), H(0.1)]} />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => <mesh key={`${r}${c}`} geometry={rbox(2.4, 2.2, 0.4, 0.1)} material={m.mist} position={[H(-7.6 + c * 3.8), H(2 - r * 4.4), H(0.8)]} />))}
    </group>
  );
}
function Curtains({ at, w, wallY, facing }: { at: number; w: number; wallY: number; facing: 1 | -1 }) {
  const m = mats(), sway = useRef<THREE.Group>(null), { invalidate } = useThree();
  useFrame(({ clock }) => { if (!introClock.current || !sway.current) return; sway.current.rotation.x = Math.sin(clock.elapsedTime * 0.9 + at) * 0.025; invalidate(); });
  return (
    <group ref={sway} position={[H(at), 0, H(wallY)]} rotation={[0, facing === 1 ? 0 : Math.PI, 0]}>
      {[-1, 1].map((s) => <mesh key={s} geometry={rbox(26, 168, 5, 1.2)} material={m.curtain} position={[H(s * (w / 2 + 16)), H(72 + 84), H(facing === 1 ? 6 : 6)]} castShadow />)}
      <mesh geometry={rbox(w + 76, 1.6, 1.6, 0.6)} material={m.steel} position={[0, H(244), H(5)]} />
    </group>
  );
}
const ART = [P.eucalyptus, P.terracotta, P.honey, P.mist];
/** Frames, a calendar and curtains derived from the home's own walls and windows: nothing is placed at fixed coordinates. */
function Decor({ structural, house }: { structural: Structural; house: typeof HOUSE }) {
  const items = useMemo(() => {
    const inRoom = (x: number, y: number) => house.rooms.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    const out: { key: string; wallId: string; kind: 'curtain' | 'frame' | 'calendar'; at: number; w: number; h: number; facing: 1 | -1; t: number; ang: number; ax: number; ay: number; art: string; z: number }[] = [];
    let n = 0;
    for (const wall of house.walls) {
      const info = wallInfo(wall, structural), nx = -Math.sin(info.ang), ny = Math.cos(info.ang);
      for (const facing of [1, -1] as const) {
        const roomAt = (d: number) => { const mid = info.len / 2; return inRoom(wall.a.x + Math.cos(info.ang) * mid + nx * facing * d, wall.a.y + Math.sin(info.ang) * mid + ny * facing * d); };
        void roomAt;
      }
      const side = (at: number, facing: 1 | -1) => inRoom(wall.a.x + Math.cos(info.ang) * at + nx * facing * (wall.t / 2 + 12), wall.a.y + Math.sin(info.ang) * at + ny * facing * (wall.t / 2 + 12));
      for (const { o, w } of info.ops) {
        if (o.kind !== 'window' || w < 100) continue;
        const facing: 1 | -1 = side(o.at, 1) ? 1 : -1, r = side(o.at, facing);
        if (r && r.floor !== 'tile') out.push({ key: `c-${o.id}`, wallId: wall.id, kind: 'curtain', at: o.at, w, h: 0, facing, t: wall.t, ang: info.ang, ax: wall.a.x, ay: wall.a.y, art: '', z: 0 });
      }
      for (const sol of info.solids) {
        const len = sol.x1 - sol.x0; if (len < 150 || n >= 6) continue;
        const at = (sol.x0 + sol.x1) / 2;
        for (const facing of [1, -1] as const) {
          const r = side(at, facing);
          if (!r || r.floor !== 'wood' || n >= 6) continue;
          out.push({ key: `f-${wall.id}-${facing}-${sol.x0}`, wallId: wall.id, kind: 'frame', at, w: 30 + (n % 3) * 10, h: 34 + (n % 2) * 10, facing, t: wall.t, ang: info.ang, ax: wall.a.x, ay: wall.a.y, art: ART[n % ART.length], z: 140 + (n % 3) * 10 }); n++;
        }
      }
    }
    return out;
  }, [house, structural]);
  return (
    <>
      {items.map((d) => (
        <group key={d.key} position={[H(d.ax), 0, H(d.ay)]} rotation={[0, -d.ang, 0]}>
          {d.kind === 'curtain'
            ? <Curtains at={d.at} w={d.w} wallY={d.facing * (d.t / 2 + 1)} facing={d.facing} />
            : <group rotation={[0, d.facing === 1 ? 0 : Math.PI, 0]} position={[H(d.at), 0, H(d.facing * (d.t / 2 + 1.3))]}><Frame x={0} y={0} w={d.w} h={d.h} rotY={0} z={d.z} art={d.art} /></group>}
        </group>
      ))}
    </>
  );
}

// ------------------------------------------------------------------------------------------------ furniture (pick + drag)
function Furniture({ def, place, selected, hovered, interactive, drag, handlers, regF, onNudge }: {
  def: (typeof HOUSE.furniture)[number]; place: Placement; selected: boolean; hovered: boolean; interactive: boolean; onNudge?: (id: string, dx: number, dy: number) => void;
  drag: boolean; handlers: ReturnType<typeof useDragHandlers>; regF: MutableRefObject<Map<string, THREE.Group>>;
}) {
  const pick = interactive && def.kind !== 'rug';
  const col = selected ? P.honey : P.mist;
  const w = def.w, d = def.d, hw = H(w / 2), hd = H(d / 2);
  return (
    <group position={[H(place.x), drag ? 0.04 : 0, H(place.y)]} rotation={[0, -rad(place.rot), 0]}
      ref={(g) => { if (g) regF.current.set(def.id, g); else regF.current.delete(def.id); }}
      onPointerDown={pick ? (e) => handlers.down(e, def.id) : undefined}
      onPointerMove={pick ? (e) => handlers.move(e, def.id) : undefined}
      onPointerUp={pick ? (e) => handlers.up(e, def.id) : undefined}
      onPointerOver={pick ? (e) => { e.stopPropagation(); handlers.over(def.id); } : undefined}
      onPointerOut={pick ? () => handlers.over(null) : undefined}>
      <FurnitureModel def={def} />
      {def.collide && <mesh geometry={plane(w + 16, d + 16)} material={mats().blob} position={[0, 0.0035, 0]} renderOrder={1} />}
      {selected && interactive && def.movable && onNudge && <Handles id={def.id} rot={place.rot} hw={hw} hd={hd} onNudge={onNudge} />}
      {(selected || hovered) && def.kind !== 'rug' && <Line points={[[-hw, 0.016, -hd], [hw, 0.016, -hd], [hw, 0.016, hd], [-hw, 0.016, hd], [-hw, 0.016, -hd]]} color={selected ? (def.movable ? P.honey : P.mist) : P.mist} lineWidth={selected ? 2.6 : 1.6} transparent opacity={selected ? 1 : 0.8} />}
    </group>
  );
}

/** Four arrows around the selected piece, in room (not furniture) directions: each click is one 10 cm step, checked like the keyboard. */
const HANDLES = [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [0, -1, 0]] as const;
function Handles({ id, rot, hw, hd, onNudge }: { id: string; rot: number; hw: number; hd: number; onNudge: (id: string, dx: number, dy: number) => void }) {
  const r = rad(rot), c = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), ex = c * hw + sn * hd, ez = sn * hw + c * hd;
  return (
    <group rotation={[0, r, 0]}>
      {HANDLES.map(([dx, dz, rz], i) => (
        <mesh key={i} position={[dx * (ex + 0.2), 0.07, dz * (ez + 0.2)]} rotation={dz ? [dz > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0] : [0, 0, rz]} renderOrder={4}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onNudge(id, dx * 10, dz * 10); }}>
          <coneGeometry args={[0.15, 0.26, 3]} /><meshBasicMaterial color={P.honey} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function useDragHandlers(opts: { interactive: boolean; layout: Layout; onObject?: (id: string | null) => void; checkMove?: SceneProps['checkMove']; onMove?: SceneProps['onMove']; onInvalid?: (r: string) => void; selectedObject: string | null }) {
  const { controls, invalidate } = useThree();
  const st = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean; start: Placement } | null>(null);
  const plane0 = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const o = useRef(opts); o.current = opts;
  const setCtl = (on: boolean) => { if (controls) (controls as unknown as { enabled: boolean }).enabled = on; };
  const ground = (e: { ray: THREE.Ray }) => (e.ray.intersectPlane(plane0, tmp) ? { x: tmp.x * 100, y: tmp.z * 100 } : null);
  const setDrag = useView.getState().setDrag;
  return {
    down: (ev: ThreeEvent<PointerEvent>, id: string) => {
      ev.stopPropagation();
      const def = HOUSE.furniture.find((f) => f.id === id)!, cur = o.current.layout[id] ?? def.home;
      const g = ground(ev);
      st.current = { id, sx: ev.clientX, sy: ev.clientY, ox: g ? g.x - cur.x : 0, oy: g ? g.y - cur.y : 0, moved: false, start: cur };
      if (def.movable && o.current.onMove) { (ev.target as unknown as Element).setPointerCapture(ev.pointerId); setCtl(false); }
    },
    move: (ev: ThreeEvent<PointerEvent>, id: string) => {
      const s = st.current; if (!s || s.id !== id) return;
      if (!s.moved && Math.hypot(ev.clientX - s.sx, ev.clientY - s.sy) < 5) return;
      const def = HOUSE.furniture.find((f) => f.id === id)!;
      if (!def.movable || !o.current.onMove) return;
      s.moved = true;
      const g = ground(ev); if (!g) return;
      const at: Placement = { x: Math.round(g.x - s.ox), y: Math.round(g.y - s.oy), rot: s.start.rot };
      const res = o.current.checkMove?.(id, at) ?? { ok: true as const };
      setDrag({ id, at, valid: res.ok, reason: res.ok ? undefined : res.reason });
      invalidate();
    },
    up: (ev: ThreeEvent<PointerEvent>, id: string) => {
      const s = st.current; if (!s || s.id !== id) return;
      ev.stopPropagation(); setCtl(true);
      try { (ev.target as unknown as Element).releasePointerCapture(ev.pointerId); } catch { /* not captured */ }
      const drag = useView.getState().drag;
      st.current = null;
      if (s.moved && drag && drag.id === id) {
        if (drag.valid) o.current.onMove?.(id, drag.at); else if (drag.reason) o.current.onInvalid?.(drag.reason);
        setDrag(null);
      } else o.current.onObject?.(o.current.selectedObject === id && false ? null : id);
      invalidate();
    },
    over: (id: string | null) => useView.getState().setHover(id),
  };
}

// ------------------------------------------------------------------------------------------------ route overlays + the chair
const v3 = (k: { x: number; y: number }, y = 0.02): [number, number, number] => [H(k.x), y, H(k.y)];

function ObstructionMarks({ list }: { list: Obstruction[] }) {
  return (
    <>
      {list.filter((o) => o.kind !== 'destination' && o.kind !== 'start').map((o) => (
        <group key={o.id}>
          <Line points={[v3(o.a, 0.03), v3(o.b, 0.03)]} color={P.terracotta} lineWidth={4} />
          {[o.a, o.b].map((p, i) => <mesh key={i} position={v3(p, 0.03)}><cylinderGeometry args={[0.018, 0.018, 0.5, 8]} /><meshBasicMaterial color={P.terracotta} toneMapped={false} /></mesh>)}
          <mesh position={v3(o.at, 0.006)} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.34, 32]} /><meshBasicMaterial color={P.terracotta} transparent opacity={0.16} depthWrite={false} toneMapped={false} /></mesh>
        </group>
      ))}
    </>
  );
}

function RouteOverlay({ route, instant }: { route: RouteResult; instant?: boolean }) {
  const all = useMemo(() => route.path.map((k: PathKey) => v3(k)), [route]);
  const [prog, setProg] = useState(instant ? 1 : 0);
  const { invalidate } = useThree();
  useEffect(() => {
    if (instant) { setProg(1); return; }
    let raf = 0; const t0 = performance.now(); setProg(0);
    const tick = () => { const u = Math.min(1, (performance.now() - t0) / 1100); setProg(u); invalidate(); if (u < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [route, instant, invalidate]);
  const pts = useMemo(() => { const n = Math.max(2, Math.ceil(all.length * prog)); return all.slice(0, n); }, [all, prog]);
  const full = route.status !== 'obstructed';
  return (
    <group>
      {pts.length > 1 && <Line points={pts} color={full ? P.eucalyptus : P.terracotta} lineWidth={2.4} dashed dashSize={0.1} gapSize={0.07} transparent opacity={0.9} />}
      <mesh position={v3(route.from, 0.014)} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.07, 0.11, 28]} /><meshBasicMaterial color={P.midnight} toneMapped={false} /></mesh>
      <mesh position={v3(route.to, 0.014)} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.1, 0.15, 28]} /><meshBasicMaterial color={full ? P.eucalyptus : P.midnight} transparent opacity={full ? 1 : 0.45} toneMapped={false} /></mesh>
      <ObstructionMarks list={route.obstructions} />
    </group>
  );
}

function ChairActor({ route, playToken, speed, audible, paused, followCam, reduced, onArrive, rest, chair, obstructed, onPick }: { onPick?: () => void; route?: RouteResult | null; playToken: number; speed?: number; audible?: boolean; paused?: boolean; followCam?: boolean; reduced: boolean; onArrive?: () => void; rest: Pose | null; chair: Wheelchair; obstructed: boolean }) {
  const { invalidate } = useThree();
  const refs: ChairRefs = { root: useRef<THREE.Group>(null), left: useRef<THREE.Group>(null), right: useRef<THREE.Group>(null), casterL: useRef<THREE.Group>(null), casterR: useRef<THREE.Group>(null), body: useRef<THREE.Group>(null), head: useRef<THREE.Group>(null) };
  const look = lookFor(useApp((st) => st.active));
  const outline = useRef<THREE.Group>(null);
  const play = useRef<{ tl: Timeline; t: number; done: boolean } | null>(null);
  const last = useRef(0);
  const lastRoll = useRef({ l: 0, r: 0 });
  const place = (x: number, y: number, h: number, rl = 0, rr = 0) => {
    const g = refs.root.current; if (!g) return;
    g.position.set(H(x), 0, H(y)); g.rotation.y = -h;
    if (refs.left.current) refs.left.current.rotation.z = -rl / 30;
    if (refs.right.current) refs.right.current.rotation.z = -rr / 30;
    const rc = -((rl + rr) / 2) / 8;                                      // 8 cm casters roll the same distance as the 30 cm wheels, so they turn faster
    if (refs.casterL?.current) refs.casterL.current.rotation.z = rc;
    if (refs.casterR?.current) refs.casterR.current.rotation.z = rc;
  };
  useEffect(() => {
    if (playToken === 0 || !route || route.path.length === 0) { play.current = null; return; }
    const tl = buildTimeline(route.path, speed);
    if (reduced) { const s = sample(tl, tl.total); play.current = { tl, t: tl.total, done: true }; place(s.x, s.y, s.h, s.rollL, s.rollR); onArrive?.(); invalidate(); return; }
    play.current = { tl, t: 0, done: false };
    follow.active = !!followCam;
    lastRoll.current = { l: 0, r: 0 };
    last.current = performance.now();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playToken]);
  useEffect(() => { if (!play.current && rest) { place(rest.x, rest.y, rest.h); invalidate(); } if (refs.root.current) refs.root.current.visible = !!(rest || play.current); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest?.x, rest?.y, rest?.h, playToken]);
  // a person is never perfectly still: a slow breath and a small settle of the head, off for reduced motion and while the tab is hidden
  useFrame(({ clock }) => {
    const b = refs.body?.current, hd = refs.head?.current; if (!b || reduced) return;
    const t = clock.elapsedTime;
    b.scale.y = 1 + Math.sin(t * 1.5) * 0.006; if (hd) hd.rotation.z = Math.sin(t * 0.55) * 0.03;
  });
  useEffect(() => {
    if (reduced || !followCam) return;                                         // ambient life only where the rehearsal is; every other screen stays still and cheap
    const id = setInterval(() => { if (!document.hidden && refs.root.current?.visible) invalidate(); }, 120);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, followCam]);
  useFrame(() => {
    const p = play.current; if (!p || p.done) return;
    const now = performance.now(), dt = Math.min(0.05, (now - last.current) / 1000); last.current = now;
    if (paused) { invalidate(); return; }
    p.t += dt;
    const s = sample(p.tl, p.t);
    if (audible) { const v = (Math.abs(s.rollL - lastRoll.current.l) + Math.abs(s.rollR - lastRoll.current.r)) / 2 / Math.max(dt, 0.001); lastRoll.current = { l: s.rollL, r: s.rollR }; audio.rolling(v); }
    place(s.x, s.y, s.h, s.rollL, s.rollR);
    follow.x = H(s.x); follow.z = H(s.y);
    if (refs.root.current) refs.root.current.visible = true;
    if (s.done) { p.done = true; follow.active = false; if (audible) audio.stopRoll(); onArrive?.(); } else invalidate();
  });
  const hw = H(chair.length / 2), hh = H(chair.width / 2);
  return (
    <group ref={refs.root} visible={!!rest} onClick={onPick ? (e) => { e.stopPropagation(); onPick(); } : undefined}>
      <WheelchairModel refs={refs} look={look} />
      <group ref={outline}>
        <Line points={[[-hw, 0.018, -hh], [hw, 0.018, -hh], [hw, 0.018, hh], [-hw, 0.018, hh], [-hw, 0.018, -hh]]} color={obstructed ? P.terracotta : P.eucalyptus} lineWidth={1.6} transparent opacity={0.85} />
      </group>
    </group>
  );
}

function Pegs({ list, onPick }: { list: Marker[]; onPick?: (id: string) => void }) {
  return (
    <>
      {list.map((m, i) => (
        <group key={i} position={[H(m.x), 0, H(m.y)]} onClick={onPick && m.id ? (e) => { e.stopPropagation(); onPick(m.id!); } : undefined}>
          <mesh position={[0, 0.2, 0]} castShadow><coneGeometry args={[0.1, 0.34, 20]} /><meshStandardMaterial color={m.color} roughness={0.6} /></mesh>
          <mesh position={[0, 0.46, 0]} castShadow><sphereGeometry args={[0.1, 20, 14]} /><meshStandardMaterial color={m.color} roughness={0.55} /></mesh>
        </group>
      ))}
    </>
  );
}

// ------------------------------------------------------------------------------------------------ lights + per-frame systems
function Lights({ minute, quality, shadows = true, introRef }: { minute: number; quality: 'high' | 'low'; shadows?: boolean; introRef?: MutableRefObject<IntroState | null> }) {
  const L = useMemo(() => lighting(minute), [minute]);
  const sun = useRef<THREE.DirectionalLight>(null);
  const { invalidate } = useThree();
  useEffect(() => { invalidate(); }, [L, invalidate]);
  useFrame(() => {
    const i = introRef?.current; if (!i || !sun.current) return;
    const k = i.mode === 'still' ? 1 : Math.min(1, Math.max(0, i.t / 3));
    sun.current.intensity = L.sunI * (0.25 + 0.75 * k);
  });
  return (
    <>
      <hemisphereLight color={L.hemiSky} groundColor={L.hemiGround} intensity={L.hemiI} />   {/* props, not args: args would rebuild the light on every minute tick */}
      <directionalLight ref={sun} color={L.sunColor} intensity={L.sunI} position={L.sun} castShadow={shadows} shadow-mapSize={quality === 'high' ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={1} shadow-camera-far={40} shadow-bias={-0.0004} shadow-normalBias={0.025} shadow-radius={4} />
      <directionalLight color="#DDE8EE" intensity={L.fillI} position={[-6, 6, -7]} />
      {/* always mounted: changing the number of lights at dusk recompiles every lit material (a visible hitch) */ HOUSE.rooms.slice(0, 6).map((r) => [(r.x + r.w / 2) / 100, 1.8, (r.y + r.h / 2) / 100]).map((p, i) => (
        <pointLight key={i} position={p as [number, number, number]} color="#FFC98A" intensity={L.night > 0.02 ? L.night * 3.2 : 0} distance={5} decay={2} />
      ))}
    </>
  );
}

const LOW = 0.075, MID = 0.52;
function Systems({ house, walls, furn, cutaway, selectedRoom, lowInterior, introRef, onFps }: { lowInterior?: boolean; house: typeof HOUSE; walls: MutableRefObject<Map<string, THREE.Group>>; furn: MutableRefObject<Map<string, THREE.Group>>; cutaway: 'auto' | 'down' | 'up'; selectedRoom: RoomId | null; introRef?: MutableRefObject<IntroState | null>; onFps?: (f: number) => void }) {
  const { camera, invalidate } = useThree();
  const meta = useMemo(() => house.walls.map((w) => {
    const c = houseCenter();
    const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    const mx = (w.a.x + w.b.x) / 200, mz = (w.a.y + w.b.y) / 200;
    const out = w.exterior ? ((mx - c.x) * nx + (mz - c.z) * ny >= 0 ? 1 : -1) : 0;
    return { id: w.id, n: [nx, ny] as const, exterior: w.exterior, mx, mz, out };
  }), [house]);
  const cur = useRef(new Map<string, number>());
  const frames = useRef({ n: 0, t: 0 });
  useFrame((_, dt) => {
    const i = introRef?.current;
    const ctr = houseCenter();
    const cx = camera.position.x - ctr.x, cz = camera.position.z - ctr.z, hl = Math.hypot(cx, cz) || 1, cdx = cx / hl, cdz = cz / hl;
    const top = Math.hypot(cx, cz) < 3;
    const rc = selectedRoom ? house.rooms.find((r) => r.id === selectedRoom) ?? null : null;
    let moving = false;
    for (const m of meta) {
      const g = walls.current.get(m.id); if (!g) continue;
      let tgt = 1;
      const facing = m.n[0] * cdx + m.n[1] * cdz;
      if (!top && cutaway !== 'up') {
        if (cutaway === 'down') tgt = LOW;
        else if (m.exterior) tgt = m.out * facing > 0.2 ? LOW : 1;
        else if (lowInterior) tgt = LOW;
        else if (Math.abs(facing) > 0.35) {
          if (rc) { const side = (m.mx - (rc.x + rc.w / 2) / 100) * cdx + (m.mz - (rc.y + rc.h / 2) / 100) * cdz; tgt = side > -0.6 ? LOW : MID; } else tgt = MID;
        }
      }
      let v = cur.current.get(m.id) ?? tgt;
      const diff = tgt - v;
      if (Math.abs(diff) > 0.002) { v += diff * Math.min(1, dt * 9); moving = true; } else v = tgt;
      cur.current.set(m.id, v);
      g.scale.y = Math.max(0.001, v);
    }
    if (moving || i) invalidate();
    // coarse frame-time probe while things move
    const f = frames.current; f.n++; f.t += dt;
    if (f.t > 1.2 && onFps) { onFps(f.n / f.t); f.n = 0; f.t = 0; }
  });
  return null;
}


// ------------------------------------------------------------------------------------------------ opening film camera
const ease3 = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
interface CamPose { az: number; polar: number; zoom: number; tx: number; ty: number; tz: number }
const mixPose = (a: CamPose, b: CamPose, u: number): CamPose => { const e = ease3(Math.max(0, Math.min(1, u))); return { az: mix(a.az, b.az, e), polar: mix(a.polar, b.polar, e), zoom: Math.exp(mix(Math.log(a.zoom), Math.log(b.zoom), e)), tx: mix(a.tx, b.tx, e), ty: mix(a.ty, b.ty, e), tz: mix(a.tz, b.tz, e) }; };

function IntroDirector({ introRef }: { introRef: MutableRefObject<IntroState | null> }) {
  const { camera, size } = useThree();
  useFrame(() => {
    const i = introRef.current; if (!i || size.width < 50) return;
    const fI = fitZoom(size.width, size.height, 'iso');
    const P = (tx: number, tz: number, z: number, az = ISO.az, polar = ISO.polar): CamPose => ({ az, polar, zoom: fI * z, tx, ty: 0.35, tz });
    const c = houseCenter(), W = c.x * 2, D = c.z * 2, fx = (v: number) => (v / 8.8) * W, fz = (v: number) => (v / 7.6) * D;   // the film was framed on the Reyes house: positions scale with the active home
    const entrance = P(fx(0.95), fz(1.75), 2.5, ISO.az - 0.1), living = P(fx(4.3), fz(1.7), 1.85), bedroom = P(fx(2.6), fz(5.9), 2.3), doorway = P(fx(4.9), fz(4.3), 2.35), home = P(fx(3.9), fz(3.8), 1);
    home.ty = 0.4;
    const sh = introClock.current ? (useView.getState().introShift ?? 0) : 0;
    if (sh) { home.zoom = fitZoom(size.width * (1 - 2 * sh), size.height, 'iso'); const px = sh * size.width / home.zoom; home.tx -= Math.cos(ISO.az) * px; home.tz += Math.sin(ISO.az) * px; }
    let pose: CamPose;
    if (i.mode === 'still') pose = [entrance, entrance, living, doorway, home][Math.min(4, Math.max(0, i.card))];
    else {
      const t = i.t, drift = (a: CamPose, k: number): CamPose => ({ ...a, tx: a.tx + k * 0.35, zoom: a.zoom * (1 + k * 0.04) });
      pose = t < 4 ? drift(entrance, t / 4) : t < 5.4 ? mixPose(drift(entrance, 1), living, (t - 4) / 1.4) : t < 8 ? drift(living, (t - 5.4) / 2.6)
        : t < 9.4 ? mixPose(drift(living, 1), bedroom, (t - 8) / 1.4) : t < 12 ? drift(bedroom, (t - 9.4) / 2.6 * 0.4) : t < 13.6 ? mixPose(drift(bedroom, 0.4), doorway, (t - 12) / 1.6)
        : t < 17 ? doorway : t < 21 ? mixPose(doorway, home, (t - 17) / 4) : home;
    }
    const s = Math.sin(pose.polar) * 40;
    camera.position.set(pose.tx + s * Math.sin(pose.az), pose.ty + Math.cos(pose.polar) * 40, pose.tz + s * Math.cos(pose.az));
    camera.zoom = pose.zoom; camera.lookAt(pose.tx, pose.ty, pose.tz); camera.updateProjectionMatrix();
  });
  return null;
}

// ------------------------------------------------------------------------------------------------ scene
export function HouseScene(p: SceneProps) {
  const { invalidate } = useThree();
  const house = useHouse();
  const wallReg = useRef(new Map<string, THREE.Group>()), furnReg = useRef(new Map<string, THREE.Group>());
  const drag = useView((s) => s.drag), hover = useView((s) => s.hover);
  const [hoverRoom, setHoverRoom] = useState<RoomId | null>(null);
  const layout = useMemo(() => effectiveLayout(p.layout, p.assumptions), [p.layout, p.assumptions]);
  const handlers = useDragHandlers({ interactive: p.interactive, layout, onObject: p.onObject, checkMove: p.checkMove, onMove: p.onMove, onInvalid: p.onInvalid, selectedObject: p.selectedObject });
  const minute = p.useTime ? p.minute ?? AFTERNOON : AFTERNOON;
  const quality = p.quality ?? 'high';
  const route = p.route ?? null;

  useEffect(() => { invalidate(); }, [p.layout, p.structural, p.assumptions, p.selectedRoom, p.selectedObject, p.route, p.showRoute, p.showDims, p.minute, p.highlightRooms, p.markers, p.labels, p.cutaway, p.lowInterior, drag, hover, invalidate]);

  const items = HOUSE.furniture.filter((d) => isVisible(d.id, p.assumptions));
  const poseOf = (id: string, home: Placement) => (drag && drag.id === id ? drag.at : layout[id] ?? home);
  const isIntro = !!p.intro;
  const t = useT(); const N = useName();
  const planRoom = useApp((st) => (p.edit && p.selectedRoom ? st.households[st.active].plan.rooms.find((x) => x.id === p.selectedRoom) : undefined));
  const marks = useMemo<Obstruction[]>(() => p.gaps ?? (route && p.showRoute && p.showDims ? route.obstructions : []), [p.gaps, route, p.showRoute, p.showDims]);
  const labels = useMemo<Label[]>(() => {
    const out: Label[] = [];
    const f = (v: number) => (p.units === 'in' ? Math.round((v / 2.54) * 10) / 10 + ' in' : Math.round(v * 10) / 10 + ' cm');
    for (const r of HOUSE.rooms) if (p.labels || r.id === p.selectedRoom || (p.interactive && r.id === hoverRoom)) out.push({ id: 'room-' + r.id, kind: 'room', x: H(r.x + r.w / 2), y: 0.02, z: H(r.y + r.h / 2), a: N(r.name), on: r.id === p.selectedRoom });
    // the same measurement (e.g. one table gap met twice on a path) is written once; every gap segment is still drawn
    for (const o of uniqueMeasurements(marks.filter((x) => x.kind !== 'destination' && x.kind !== 'start'))) {
      const title = t(o.kind === 'step' ? 'v4.sp.l.step' : o.kind === 'doorway' ? 'v4.sp.recorded' : o.kind === 'furniture-gap' ? 'v4.sp.l.gap' : 'v4.sp.l.turn');
      const stop = route && route.path.length ? route.path[route.stopIndex] ?? route.from : null;
      out.push({ id: 'dim-' + o.id, kind: 'dim', x: H(o.at.x), y: 0.03, z: H(o.at.y), ...(stop ? { fx: H(stop.x), fy: 0.5, fz: H(stop.y) } : {}), a: o.kind === 'step' ? f(o.requiredCm) : f(o.clearCm), b: title, c: o.kind === 'step' ? f(o.clearCm) + ' ' + t('v4.sp.l.maxStep') : f(o.requiredCm) + ' ' + t('v4.sp.l.modeled') });
    }
    if (p.edit && p.selectedRoom && !p.selectedDoor) {
      const r = HOUSE.rooms.find((x) => x.id === p.selectedRoom);
      if (r && planRoom) { out.push({ id: 'rw', kind: 'dim', x: H(r.x + r.w / 2), y: 0.03, z: H(r.y + 8), a: f(planRoom.x1 - planRoom.x0) }, { id: 'rd', kind: 'dim', x: H(r.x + 8), y: 0.03, z: H(r.y + r.h / 2), a: f(planRoom.y1 - planRoom.y0) }); }
    }
    const door = p.edit && p.selectedDoor ? openingById(p.selectedDoor) : null, wall = door && HOUSE.walls.find((w) => w.id === door.wallId);
    if (door && wall && !marks.some((o) => o.openingId === door.id)) {   // the gap label already states this opening
      const len = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y) || 1;
      out.push({ id: 'door-w', kind: 'dim', x: H(wall.a.x + ((wall.b.x - wall.a.x) / len) * door.at), y: 0.03, z: H(wall.a.y + ((wall.b.y - wall.a.y) / len) * door.at), a: f(effectiveOpeningWidth(door, p.structural)), b: t('v4.sp.recorded') });
    }
    (p.markers ?? []).forEach((m, i) => out.push({ id: 'peg-' + i, kind: 'peg', x: H(m.x), y: 0.78, z: H(m.y), a: m.label, color: m.color }));
    return out;
  }, [p.labels, p.selectedRoom, planRoom, p.selectedDoor, p.edit, p.structural, hoverRoom, p.interactive, route, marks, p.markers, p.units, house, t, N]);

  return (
    <>
      <CameraRig id={p.id} linked={p.linked} initial={p.initialView ?? 'iso'} paused={isIntro || !!p.held} shift={p.viewShift ?? 0} drift={p.drift} />
      {p.intro && <IntroDirector introRef={p.intro} />}
      <ReadyFlag />
      <Lights minute={minute} quality={quality} shadows={p.shadows} introRef={p.intro} />
      <Systems house={house} walls={wallReg} furn={furnReg} cutaway={p.cutaway ?? 'auto'} selectedRoom={p.selectedRoom} lowInterior={p.lowInterior} introRef={p.intro} onFps={useView.getState().setFps} />
      <Built build={p.build} from={3.3} mode="show">
        <Ground structural={p.structural} />
        <Floors onRoom={(r) => p.onRoom?.(r)} onHover={setHoverRoom} highlight={p.highlightRooms ?? []} selected={p.selectedRoom} interactive={p.interactive} />
      </Built>
      <Built build={p.build} from={3.4} mode="rise">
        <Walls structural={p.structural} reg={wallReg} house={house} interactive={p.interactive && !!p.edit} selectedDoor={p.edit ? p.selectedDoor : null} onDoor={p.onDoor} />
        <Decor structural={p.structural} house={house} />
      </Built>
      {items.map((d) => (
        <Furniture key={d.id} def={d} place={poseOf(d.id, d.home)} selected={p.selectedObject === d.id} hovered={hover === d.id && p.interactive} interactive={p.interactive} drag={drag?.id === d.id} handlers={handlers} regF={furnReg} onNudge={p.edit ? p.onNudge : undefined} />
      ))}
      {drag && <DragGhost drag={drag} from={layout[drag.id]} />}
      {p.gaps && <ObstructionMarks list={p.gaps} />}
      {p.edit && p.selectedRoom && !p.selectedDoor && <RoomDims id={p.selectedRoom} />}
      {route && p.showRoute && <RouteOverlay route={route} instant={!!p.reduced || isIntro} />}
      {p.build && <FurnitureSettle build={p.build} furn={furnReg} />}
      {p.extra}
      <Built build={p.build} from={4.9} mode="show"><ChairActor route={route} playToken={p.playToken ?? 0} speed={p.chairSpeed} audible={p.audible} paused={p.paused} followCam={p.follow} reduced={!!p.reduced} onArrive={p.onArrive} rest={p.rest ?? null} chair={p.chair} obstructed={route?.status === 'obstructed'} onPick={p.interactive && p.onPerson ? () => p.onPerson!('patient') : undefined} /></Built>
      {(p.ghosts ?? []).map((g) => { const d = HOUSE.furniture.find((f) => f.id === g.id)!, r = rad(g.rot), c = Math.cos(r), sn = Math.sin(r); return <Line key={g.id} points={([[-d.w / 2, -d.d / 2], [d.w / 2, -d.d / 2], [d.w / 2, d.d / 2], [-d.w / 2, d.d / 2], [-d.w / 2, -d.d / 2]] as const).map(([x, y]) => [H(g.x + x * c - y * sn), 0.02, H(g.y + x * sn + y * c)] as [number, number, number])} color={P.honey} lineWidth={2.4} dashed dashSize={0.1} gapSize={0.07} />; })}
      <Pegs list={p.markers ?? []} onPick={p.interactive ? p.onPerson : undefined} />
      <LabelProjector id={p.id} items={labels} />
    </>
  );
}

// ------------------------------------------------------------------------------------------------ V6 opening build-up
const easeOut = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
const easeBack = (u: number) => { const x = Math.min(1, Math.max(0, u)), c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/** Hides (show) or raises from the floor (rise) its children while the opening builds the house; a plain group otherwise. */
function Built({ build, from, mode, children }: { build?: MutableRefObject<number | null>; from: number; mode: 'show' | 'rise'; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const el = g.current; if (!el) return;
    const b = build?.current;
    if (b == null) { el.visible = true; el.scale.y = 1; return; }
    el.visible = b >= from;
    if (mode === 'rise') el.scale.y = Math.max(0.001, easeOut((b - from) / 1.2));
  });
  return <group ref={g}>{children}</group>;
}
/** Furniture drops into each room one piece after another, then rests exactly where the layout puts it. */
function FurnitureSettle({ build, furn }: { build: MutableRefObject<number | null>; furn: MutableRefObject<Map<string, THREE.Group>> }) {
  const base = useRef(new Map<string, number>());
  useFrame(() => {
    const b = build.current, list = [...furn.current.entries()];
    list.forEach(([id, g], i) => {
      if (!base.current.has(id)) base.current.set(id, g.position.y);
      const y0 = base.current.get(id)!;
      if (b == null) { g.position.y = y0; g.visible = true; return; }
      const u = (b - 4.0 - i * 0.045) / 0.5;
      g.visible = u > 0;
      g.position.y = y0 + (1 - easeBack(u)) * 0.9;
    });
  });
  return null;
}

/** The footprint while a piece is being dragged: filled and outlined green where it may go, terracotta where it may not, with the original spot dashed. */
function DragGhost({ drag, from }: { drag: NonNullable<ReturnType<typeof useView.getState>['drag']>; from?: Placement }) {
  const def = HOUSE.furniture.find((f) => f.id === drag.id)!;
  const box = (pl: Placement, y: number) => { const r = rad(pl.rot), c = Math.cos(r), s = Math.sin(r), hw = def.w / 2, hd = def.d / 2; return ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]] as const).map(([x, z]) => [H(pl.x + x * c - z * s), y, H(pl.y + x * s + z * c)] as [number, number, number]); };
  const col = drag.valid ? P.eucalyptus : P.terracotta;
  return (
    <>
      <Line points={box(drag.at, 0.03)} color={col} lineWidth={3.2} />
      <group position={[H(drag.at.x), 0.02, H(drag.at.y)]} rotation={[0, -rad(drag.at.rot), 0]}><mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}><planeGeometry args={[H(def.w), H(def.d)]} /><meshBasicMaterial color={col} transparent opacity={0.28} depthWrite={false} toneMapped={false} /></mesh></group>
      {from && <Line points={box(from, 0.025)} color={P.mist} lineWidth={2} dashed dashSize={0.1} gapSize={0.07} />}
    </>
  );
}

/** The two inside measurements of the selected room, drawn along its north and west walls. */
function RoomDims({ id }: { id: string }) {
  const r = HOUSE.rooms.find((x) => x.id === id); if (!r) return null;
  const x0 = H(r.x + 8), x1 = H(r.x + r.w - 8), z0 = H(r.y + 8), z1 = H(r.y + r.h - 8);
  return <><DimLine a={[x0, 0.05, z0]} b={[x1, 0.05, z0]} /><DimLine a={[x0, 0.05, z0]} b={[x0, 0.05, z1]} /></>;
}

function ReadyFlag() {
  const { invalidate } = useThree();
  useEffect(() => { const t = setTimeout(() => { useView.getState().setIntroReady(true); invalidate(); }, 350); return () => clearTimeout(t); }, [invalidate]);
  return null;
}
