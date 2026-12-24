'use client';
import { useMemo } from 'react';
import { useHouse } from '@/store/useHouse';
import { useT } from '@/i18n';
import { PlanMini, type PlanMarker } from '../PlanMini';
import type { Layout } from '@/domain/types';
import type { FindingView } from './findings-view';

/** The floor plan, drawn from the real geometry, with a numbered marker for every finding that has a place. */
export function ReviewPlan({ findings, numbers, layout, active, onPick }: { findings: FindingView[]; numbers: Record<string, number>; layout: Layout; active: string | null; onPick: (id: string) => void }) {
  const t = useT(), house = useHouse();
  const markers = useMemo<PlanMarker[]>(() => findings.filter((f) => f.at && numbers[f.item.id]).map((f) => ({ id: f.item.id, n: numbers[f.item.id], x: f.at!.x, y: f.at!.y, label: t('v4.hm.rv.marker', { n: numbers[f.item.id], title: f.title }) })), [findings, numbers, t]);
  return (
    <figure className="rv-plan noprint">
      <figcaption className="h3">{t('v4.hm.rv.plan')}</figcaption>
      <PlanMini house={house} layout={layout} label={markers.length ? t('v4.hm.rv.planAlt', { n: markers.length }) : t('v4.hm.rv.planAlt0')} markers={markers} active={active} onMarker={onPick} />
    </figure>
  );
}
