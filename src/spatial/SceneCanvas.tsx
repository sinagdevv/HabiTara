'use client';
import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { HouseScene, type SceneProps } from './HouseScene';
import { usePrefs } from '@/store/prefs';
import { useView } from './view';
import { LabelLayer } from './labels';

export type CanvasProps = SceneProps & { frameloop?: 'always' | 'demand'; className?: string };

/** Hosts one R3F canvas: capped pixel ratio, on-demand rendering, WebGL context-loss recovery, adaptive quality. */
export function SceneCanvas({ frameloop = 'demand', className, ...scene }: CanvasProps) {
  const pq = usePrefs((s) => s.quality);
  const fps = useView((s) => s.fps);
  const [low, setLow] = useState(false);
  const bad = useRef(0);
  useEffect(() => {
    if (pq !== 'auto') return;
    bad.current = fps < 26 ? bad.current + 1 : 0;
    if (bad.current >= 2) setLow(true);
  }, [fps, pq]);
  const q = pq === 'auto' ? (low ? 'low' : 'high') : pq;
  const quality = q === 'balanced' ? 'high' : q;
  const dprMax = Math.min(q === 'high' ? 1.75 : q === 'balanced' ? 1.3 : 1.05, frameloop === 'always' ? 1.25 : 9);   // the film renders every frame, so it gets a lower pixel ratio
  const shadowsOn = usePrefs((st) => st.shadows);

  return (
    <>
    <Canvas
      className={className} orthographic frameloop={frameloop} shadows={shadowsOn ? 'percentage' : false}
      dpr={[1, dprMax]}
      camera={{ position: [10, 18, 10], zoom: 60, near: 0.1, far: 140 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      onCreated={({ gl, invalidate }) => {
        const el = gl.domElement;
        el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => { if (el.isConnected) useView.getState().setWebgl('lost'); }, 80); });   // an unmount also fires this; only a canvas still on the page has really lost its context
        el.addEventListener('webglcontextrestored', () => { useView.getState().setWebgl('ok'); invalidate(); });
        gl.setClearColor(0x000000, 0);
      }}
      onPointerMissed={scene.interactive ? () => scene.onObject?.(null) : undefined}
      aria-hidden="true"
    >
      <HouseScene {...scene} quality={quality} shadows={shadowsOn} />
    </Canvas>
    <LabelLayer id={scene.id} />
    </>
  );
}

export function webglAvailable(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
