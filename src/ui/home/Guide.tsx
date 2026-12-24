'use client';
import type { ReactNode } from 'react';
import { GUIDE_TOPICS, type GuideTopic } from '@/domain/measureGuide';
import { useT } from '@/i18n';

// Original, deliberately plain diagrams. Each has a text equivalent right below it, so nothing depends on the picture.
const Arrow = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => (
  <g className="d"><line x1={x1} y1={y1} x2={x2} y2={y2} /><line x1={x1} y1={y1 - 4} x2={x1} y2={y1 + 4} /><line x1={x2} y1={y2 - 4} x2={x2} y2={y2 + 4} /></g>
);
const Frame = ({ children, label }: { children: ReactNode; label: string }) => <svg className="hm-svg" viewBox="0 0 220 110" role="img" aria-label={label}>{children}</svg>;

const DIAGRAMS: Record<GuideTopic, (label: string) => ReactNode> = {
  door: (l) => (<Frame label={l}><rect className="w" x="10" y="40" width="70" height="14" /><rect className="w" x="140" y="40" width="70" height="14" /><path className="l" d="M80 47 v40 M140 47 v40" /><Arrow x1={80} y1={30} x2={140} y2={30} /><text x="92" y="22">door opening</text></Frame>),
  passage: (l) => (<Frame label={l}><rect className="w" x="10" y="10" width="200" height="14" /><rect className="w" x="10" y="86" width="200" height="14" /><rect className="l" x="95" y="50" width="30" height="30" /><Arrow x1={60} y1={24} x2={60} y2={86} /><text x="68" y="60">passage</text></Frame>),
  room: (l) => (<Frame label={l}><rect className="l" x="30" y="15" width="160" height="70" /><Arrow x1={30} y1={98} x2={190} y2={98} /><Arrow x1={14} y1={15} x2={14} y2={85} /><text x="82" y="55">inside, wall to wall</text></Frame>),
  furniture: (l) => (<Frame label={l}><rect className="l" x="55" y="25" width="110" height="50" /><Arrow x1={55} y1={90} x2={165} y2={90} /><Arrow x1={180} y1={25} x2={180} y2={75} /><text x="78" y="54">floor footprint</text></Frame>),
  equipment: (l) => (<Frame label={l}><circle className="l" cx="70" cy="60" r="32" /><circle className="l" cx="150" cy="60" r="32" /><rect className="l" x="70" y="35" width="80" height="45" /><Arrow x1={38} y1={103} x2={182} y2={103} /><text x="62" y="14">widest point, outside to outside</text></Frame>),
};

export function Guide() {
  const t = useT();
  return (
    <div>
      <p className="muted small measure">{t('home.g.intro')}</p>
      {GUIDE_TOPICS.map((k) => (
        <section key={k} className="hm-guide">
          <h4 className="h3">{t(`home.g.${k === 'furniture' ? 'furn' : k === 'equipment' ? 'equip' : k}`)}</h4>
          {DIAGRAMS[k](t(`home.g.${k === 'furniture' ? 'furn' : k === 'equipment' ? 'equip' : k}`))}
          <p className="small">{t(`home.g.${k === 'furniture' ? 'furn' : k === 'equipment' ? 'equip' : k}.t`)}</p>
        </section>
      ))}
      <p className="small faint">{t('home.g.unit')}</p>
    </div>
  );
}
