'use client';
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

// Labels for the 3D scene are plain DOM elements positioned from the camera each frame. This avoids mounting a React root
// per label (drei's Html does) and keeps text crisp. A label can carry a leader: the box sits at (lx, ly, lz) and a thin
// line runs to the measured point, so a finding never sits on top of the thing it describes.
export interface Label { id: string; x: number; y: number; z: number; fx?: number; fy?: number; fz?: number; kind: 'dim' | 'room' | 'peg'; a: string; b?: string; c?: string; on?: boolean; color?: string }

const useLabels = create<{ by: Record<string, Label[]>; set: (id: string, l: Label[]) => void }>((set) => ({ by: {}, set: (id, l) => set((s) => ({ by: { ...s.by, [id]: l } })) }));
const els = new Map<string, HTMLElement>();
const lines = new Map<string, SVGLineElement>();

export function LabelLayer({ id }: { id: string }) {
  const items = useLabels((s) => s.by[id]) ?? [];
  return (
    <div className="lbl-layer" aria-hidden="true">
      <svg className="lead-layer" width="100%" height="100%">
        {items.filter((l) => l.fx != null).map((l) => <line key={l.id} ref={(el) => { const k = `${id}|${l.id}`; if (el) lines.set(k, el); else lines.delete(k); }} stroke="var(--terra)" strokeWidth="1.6" />)}
      </svg>
      {items.map((l) => (
        <div key={l.id} className={`lbl lbl-${l.kind}${l.fx != null ? ' lead' : ''}`} ref={(el) => { const k = `${id}|${l.id}`; if (el) els.set(k, el); else els.delete(k); }}>
          {l.kind === 'dim' && <div className="dim-tag"><strong>{l.a}</strong>{l.b && <span>{l.b}</span>}{l.c && <em>{l.c}</em>}</div>}
          {l.kind === 'room' && <div className={`room-tag${l.on ? ' on' : ''}`}>{l.a}</div>}
          {l.kind === 'peg' && <div className="peg-tag" style={l.color ? { borderLeft: '5px solid ' + l.color } : undefined}>{l.a}</div>}
        </div>
      ))}
    </div>
  );
}

export function LabelProjector({ id, items }: { id: string; items: Label[] }) {
  const { camera, size, invalidate } = useThree();
  const list = useRef<Label[]>(items);
  const v = useRef(new THREE.Vector3()), w = useRef(new THREE.Vector3());
  useEffect(() => {
    list.current = items; useLabels.getState().set(id, items);
    invalidate(); const t = setTimeout(invalidate, 60); return () => clearTimeout(t);
  }, [items, id, invalidate]);
  useEffect(() => () => useLabels.getState().set(id, []), [id]);
  useFrame(() => {
    for (const l of list.current) {
      const el = els.get(`${id}|${l.id}`); if (!el) continue;
      v.current.set(l.x, l.y, l.z).project(camera);
      if (v.current.z > 1 || Math.abs(v.current.x) > 1.2 || Math.abs(v.current.y) > 1.2) { el.style.display = 'none'; lines.get(`${id}|${l.id}`)?.setAttribute('visibility', 'hidden'); continue; }
      el.style.display = '';
      const ax = ((v.current.x + 1) / 2) * size.width, ay = ((1 - v.current.y) / 2) * size.height;
      let px = ax, py = ay;
      if (l.fx != null) {
        // screen-space leader: push the box away from what it must not cover (the chair), keep it inside the view
        w.current.set(l.fx, l.fy ?? 0.4, l.fz!).project(camera);
        let dx = ax - ((w.current.x + 1) / 2) * size.width, dy = ay - ((1 - w.current.y) / 2) * size.height;
        const dl = Math.hypot(dx, dy); if (dl < 24) { dx = 0.8; dy = 0.6; } else { dx /= dl; dy /= dl; }
        if (Math.abs(dx) < 0.35) dx = dx < 0 ? -0.5 : 0.5;
        px = Math.max(100, Math.min(size.width - 100, ax + dx * 190)); py = Math.max(60, Math.min(size.height - 110, ay + dy * 120 + 30));
        const ln = lines.get(`${id}|${l.id}`);
        if (ln) { ln.setAttribute('visibility', 'visible'); ln.setAttribute('x1', String(ax)); ln.setAttribute('y1', String(ay)); ln.setAttribute('x2', String(px)); ln.setAttribute('y2', String(py + 16)); }
      }
      el.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    }
  });
  return null;
}
