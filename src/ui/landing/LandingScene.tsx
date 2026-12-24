'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { IntroState } from '@/spatial/HouseScene';
import { SceneCanvas } from '@/spatial/SceneCanvas';
import { useView } from '@/spatial/view';
import { HOUSE, setActiveHouse } from '@/domain/house';
import { freshDemo, houseOf } from '@/store/model';
import { useApp } from '@/store/app';
import { HouseOverride } from '@/store/useHouse';
import { DEFAULT_CHAIR } from '@/domain/scenario';
import type { Layout } from '@/domain/types';

// The landing page's 3D house: always the fictional Reyes seed, never the visitor's saved household.
// One canvas for the whole page; scroll chapters only send camera commands and change light, cutaway and layout props.
export type Chapter = 0 | 1 | 2 | 3 | 4 | 5;
const MINUTE: Record<Chapter, number> = { 0: 7 * 60 + 40, 1: 10 * 60, 2: 14 * 60, 3: 16 * 60 + 40, 4: 12 * 60, 5: 16 * 60 };
const demo = freshDemo('reyes'), house = houseOf(demo);
// the chair waits in the hallway, facing the 60 cm bathroom door (x 490 on the hall/bathroom wall at y 440)
const AT_DOOR = { x: 490, y: 440 - 72, h: Math.PI / 2 };

// V5.2 opening: about 12 s, played by the existing film director (entrance -> living -> Ernesto -> doorway -> pull-out) inside this
// same canvas, then the camera rests on the hero view. Silent. `onT` reports progress so the page can reveal text in step.
export const OPENING_S = 12;
const FILM_SPAN = 21;                       // the director's timeline (seconds) that the opening compresses into OPENING_S

export function LandingScene({ chapter, moved, reduced, shift, opening = false, onT }: { chapter: Chapter; moved: boolean; reduced: boolean; shift: number; opening?: boolean; onT?: (t: number) => void }) {
  const intro = useRef<IntroState | null>(null);
  const [filmT, setFilmT] = useState(0);
  useEffect(() => {
    if (!opening) { intro.current = null; return; }
    let raf = 0, held = 0, last = performance.now(); const start = last; let lastReport = -1;
    const tick = (now: number) => {
      const dt = now - last; last = now;
      if (document.hidden) held += dt;                                         // pause while the tab is hidden
      const t = Math.min(OPENING_S, (now - start - held) / 1000);
      intro.current = { t: t * (FILM_SPAN / OPENING_S), mode: 'film', card: 0 };
      if (Math.floor(t * 10) !== lastReport) { lastReport = Math.floor(t * 10); setFilmT(t); onT?.(t); }
      if (t < OPENING_S) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); intro.current = null; };
  }, [opening]); // eslint-disable-line react-hooks/exhaustive-deps
  const T = filmT * (FILM_SPAN / OPENING_S);
  useEffect(() => {
    setActiveHouse(house);
    return () => { const s = useApp.getState(); const h = s.households[s.active]; if (h) setActiveHouse(houseOf(h)); };
  }, []);
  useEffect(() => {
    if (opening) return;
    const v = useView.getState();
    const id = requestAnimationFrame(() => {
      if (chapter === 1) v.send({ kind: 'point', x: 470, y: 470, span: 760 });
      else if (chapter === 2) v.send({ kind: 'room', room: 'living' });
      else if (chapter === 3) v.send({ kind: 'point', x: 330, y: 560, span: 980 });
      else v.send({ kind: 'reset' });
    });
    return () => cancelAnimationFrame(id);
  }, [chapter, opening]);
  const layout: Layout = useMemo(() => {
    const base = demo.layout;
    if (!moved) return base;
    const d = base['dining-set'] ?? HOUSE.furniture.find((f) => f.id === 'dining-set')?.home;
    return d ? { ...base, 'dining-set': { ...d, y: d.y + 30 } } : base;
  }, [moved]);
  const markers = chapter === 3 ? demo.caregivers.slice(0, 2).map((c, i) => ({ x: 120 + i * 140, y: 600, label: c.name.split(' ')[0], color: c.color, id: c.id })) : [];
  return (
    <HouseOverride.Provider value={house}>
      <SceneCanvas id="landing" interactive={false} frameloop={opening ? 'always' : 'demand'} intro={opening ? intro : undefined} layout={layout} structural={demo.structural} assumptions={demo.assumptions} chair={DEFAULT_CHAIR}
        selectedRoom={null} selectedObject={null} rest={opening || chapter === 1 ? AT_DOOR : null} restLabel="68 cm"
        minute={opening ? Math.round(440 + Math.min(1, Math.max(0, (T - 17) / 4)) * 400) : MINUTE[chapter]} useTime labels={false} units="cm" lowInterior={opening ? T >= 17 : chapter >= 1 && chapter <= 3} cutaway="auto" reduced={reduced}
        highlightRooms={chapter === 1 ? ['bathroom'] : chapter === 2 ? ['living', 'dining'] : []} markers={markers}
        ghosts={moved && chapter === 2 ? [{ id: 'dining-set', ...demo.layout['dining-set'] }] : undefined}
        viewShift={shift} drift={!opening && chapter === 0 && !reduced} />
    </HouseOverride.Provider>
  );
}
