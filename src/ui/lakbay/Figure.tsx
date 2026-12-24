'use client';
import { ClearanceDiagram, StepDiagram, TurningSpaceDiagram } from '@/ui/diagrams';
import { useT } from '@/i18n';
import { cm, type ObstructionFigure } from './derive';

/** The right diagram for one engine obstruction. Numbers come straight from the figure; `names` are the household's own furniture labels. */
export function LkFigure({ fig, chair, names, whatIf, replayKey, testid }: { fig: ObstructionFigure; chair: { width: number; length: number } | null; names?: string[]; whatIf?: boolean; replayKey?: string | number; testid?: string }) {
  const t = useT();
  const short = (n?: string) => (n && n.length > 20 ? `${n.slice(0, 19)}…` : n);
  if (fig.type === 'gap') {
    const furn = fig.kind === 'furniture', over = fig.diffCm > 0;
    return <ClearanceDiagram clearCm={fig.clearCm} chairCm={fig.chairCm} chairLengthCm={chair?.length} kind={fig.kind} replayKey={replayKey} testid={testid}
      title={t('v4.lk.g.gapTitle')} desc={t('v4.lk.g.gapDesc', { gap: cm(fig.clearCm), chair: cm(fig.chairCm), verdict: over ? t('v4.lk.g.over', { cm: cm(fig.diffCm) }) : t('v4.lk.g.fits') })}
      labels={{ opening: t(furn ? 'v4.lk.g.gap' : 'v4.lk.g.door', { cm: cm(fig.clearCm) }), chair: t('v4.lk.g.chair', { cm: cm(fig.chairCm) }), each: t('v4.lk.g.each', { cm: `${Math.round(fig.diffCm * 50) / 100} cm` }), stop: t('v4.lk.g.stop'), approach: t('v4.lk.g.dir'),
        sideA: furn ? short(names?.[0]) : undefined, sideB: furn ? short(names?.[1]) ?? t('v4.lk.g.wall') : undefined, whatIf: whatIf ? t('v4.lk.g.tag') : undefined }} />;
  }
  if (fig.type === 'turn' && chair) {
    return <TurningSpaceDiagram availableCm={fig.availableCm} neededCm={fig.neededCm} chairWidthCm={chair.width} chairLengthCm={chair.length}
      title={t('v4.lk.g.turnTitle')} desc={t('v4.lk.g.turnDesc', { avail: cm(fig.availableCm), need: cm(fig.neededCm) })}
      labels={{ available: t('v4.lk.g.avail', { cm: cm(fig.availableCm) }), needed: t('v4.lk.g.need', { cm: cm(fig.neededCm) }), conceptual: t('v4.lk.g.concept') }} />;
  }
  if (fig.type === 'step') {
    return <StepDiagram stepCm={fig.stepCm} maxCm={fig.maxCm} title={t('v4.lk.g.stepTitle')} desc={t('v4.lk.g.stepDesc', { step: cm(fig.stepCm), max: cm(fig.maxCm) })}
      labels={{ step: t('v4.lk.g.step', { cm: cm(fig.stepCm) }), max: t('v4.lk.g.max', { cm: cm(fig.maxCm) }) }} />;
  }
  return null;
}
