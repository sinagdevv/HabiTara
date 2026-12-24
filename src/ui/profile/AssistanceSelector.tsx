'use client';
import { ActivityIllustration, NEED_KEYS } from '@/ui/diagrams';
import { useT } from '@/i18n';
import type { AssistArea } from '@/store/model';
import { NEED_AREA, toggleAssist } from './mapping';

/** Six illustrated activities (multi-select) plus the two existing escape hatches: something else / not sure yet. */
export function AssistanceSelector({ value, other, onChange, onOther, legend }: { value: AssistArea[]; other: string; onChange: (v: AssistArea[]) => void; onOther: (s: string) => void; legend: string }) {
  const t = useT();
  return (
    <div className="kal-body">
      <div className="pick" role="group" aria-label={legend} data-testid="assist-selector">
        {NEED_KEYS.map((k) => (
          <button key={k} type="button" className="pick-o" aria-pressed={value.includes(NEED_AREA[k])} onClick={() => onChange(toggleAssist(value, NEED_AREA[k]))} data-testid={`need-${k}`}>
            <ActivityIllustration kind={k} size={128} />
            <span>{t(`v4.pf.need.${k}`)}</span>
          </button>
        ))}
      </div>
      <div className="row">
        {(['other', 'unknown'] as const).map((a) => (
          <button key={a} type="button" className="pf-chip" aria-pressed={value.includes(a)} onClick={() => onChange(toggleAssist(value, a))}>{t(`v4.pf.need.${a}`)}</button>
        ))}
      </div>
      {value.includes('other') && <label className="field">{t('v4.pf.needOther')}<input type="text" value={other} onChange={(e) => onOther(e.target.value)} /></label>}
    </div>
  );
}
