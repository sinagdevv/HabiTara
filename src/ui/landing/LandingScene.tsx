'use client';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { WordToHouse, OPENING_S } from './WordToHouse';
import { ScrollDirector } from './ScrollDirector';
import { SceneCanvas } from '@/spatial/SceneCanvas';
import { useView } from '@/spatial/view';
import { HOUSE, setActiveHouse } from '@/domain/house';
import { freshDemo, houseOf } from '@/store/model';
import { useApp } from '@/store/app';
import { HouseOverride } from '@/store/useHouse';
import { DEFAULT_CHAIR } from '@/domain/scenario';
import type { Layout } from '@/domain/types';

// The landing page's 3D house: always the fictional Reyes seed, never the visitor's saved household.
// One fixed full-viewport canvas for the whole page. The camera belongs to the opening, then to the scroll director
// (continuous, reversible); chapters only switch light, cutaway, highlights and the chair, at chapter boundaries.
export type Chapter = number;                 // 0 hero · 1 homecoming · 2 doorway · 3 living · 4 bedroom · 5 homes · 6 end
const MINUTE = [7 * 60 + 40, 9 * 60, 10 * 60 + 30, 14 * 60, 16 * 60 + 40, 12 * 60, 16 * 60];
const demo = freshDemo('reyes'), house = houseOf(demo);
// the chair waits in the hallway, facing the 60 cm bathroom door (x 490 on the hall/bathroom wall at y 440)
const AT_DOOR = { x: 490, y: 440 - 72, h: Math.PI / 2 };
export { OPENING_S };

export function LandingScene({ chapter, moved, reduced, progress, opening = false, onT }: { chapter: Chapter; moved: boolean; reduced: boolean; progress: MutableRefObject<number>; opening?: boolean; onT?: (t: number) => void }) {
  const clock = useRef<number | null>(null);
  const [filmT, setFilmT] = useState(0);
  useEffect(() => {
    if (!opening) { clock.current = null; return; }
    let raf = 0, held = 0, last = performance.now(); const start = last; let lastReport = -1;
    const tick = (now: number) => {
      const dt = now - last; last = now;
      if (document.hidden || !useView.getState().introReady) held += dt;          // wait for the scene to be ready; pause while the tab is hidden
      const t = Math.min(OPENING_S, (now - start - held) / 1000);
      clock.current = t;
      if (Math.floor(t * 10) !== lastReport) { lastReport = Math.floor(t * 10); setFilmT(t); onT?.(t); }
      if (t < OPENING_S) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); clock.current = null; };
  }, [opening]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setActiveHouse(house);
    return () => { const s = useApp.getState(); const h = s.households[s.active]; if (h) setActiveHouse(houseOf(h)); };
  }, []);
  const layout: Layout = useMemo(() => {
    const base = demo.layout;
    if (!moved) return base;
    const d = base['dining-set'] ?? HOUSE.furniture.find((f) => f.id === 'dining-set')?.home;
    return d ? { ...base, 'dining-set': { ...d, y: d.y + 30 } } : base;
  }, [moved]);
  const markers = chapter === 4 ? demo.caregivers.slice(0, 2).map((c, i) => ({ x: 120 + i * 140, y: 600, label: c.name.split(' ')[0], color: c.color, id: c.id })) : [];
  return (
    <HouseOverride.Provider value={house}>
      <SceneCanvas id="landing" interactive={false} frameloop={opening ? 'always' : 'demand'} build={opening ? clock : undefined} held
        extra={opening ? <WordToHouse clock={clock} done={false} /> : <ScrollDirector progress={progress} reduced={reduced} />}
        layout={layout} structural={demo.structural} assumptions={demo.assumptions} chair={DEFAULT_CHAIR}
        selectedRoom={null} selectedObject={null} rest={opening || chapter === 2 ? AT_DOOR : null} restLabel="68 cm"
        minute={opening ? Math.round(6 * 60 + 50 + Math.min(1, Math.max(0, (filmT - 3.6) / 2.4)) * 110) : MINUTE[chapter] ?? MINUTE[0]} useTime labels={false} units="cm"
        lowInterior={!opening && chapter >= 2 && chapter <= 4} cutaway="auto" reduced={reduced}
        highlightRooms={chapter === 2 ? ['bathroom'] : chapter === 3 ? ['living', 'dining'] : []} markers={markers}
        ghosts={moved && chapter === 3 ? [{ id: 'dining-set', ...demo.layout['dining-set'] }] : undefined} />
    </HouseOverride.Provider>
  );
}
