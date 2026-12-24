'use client';
import { useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { can, whyNot } from '@/domain/permissions';
import { emit } from '@/store/events';
import { useT, useLang } from '@/i18n';
import { trMsg } from '@/i18n/names';
import { PeriodIcon, StepIllustration, periodOf } from '../diagrams';
import { LabelTag } from '../kit';
import { when } from '../ItemCard';
import type { Model } from '../useModel';
import type { FindingView } from './findings-view';

/** The opening and the chair drawn to the same scale from the two real widths. Over-hang is hatched, so it reads without colour. */
function WidthDrawing({ open, chair, label }: { open: number; chair: number; label: string }) {
  const k = 78 / Math.max(open, chair, 1), o = open * k, c = chair * k, x = 48;
  return (
    <svg className="fd-w" viewBox="0 0 96 48" width="96" height="48" role="img" aria-label={label} fill="none" stroke="currentColor" strokeWidth="1.6">
      <defs><pattern id="fd-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V4" stroke="var(--terra)" strokeWidth="1.4" /></pattern></defs>
      <path d={`M2 11H${x - o / 2}M${x + o / 2} 11H94`} strokeWidth="4" strokeLinecap="butt" />
      <rect x={x - c / 2} y="22" width={c} height="16" rx="3" fill="var(--euc-wash)" />
      {c > o && <><rect x={x - c / 2} y="22" width={(c - o) / 2} height="16" rx="3" fill="url(#fd-hatch)" /><rect x={x + o / 2} y="22" width={(c - o) / 2} height="16" rx="3" fill="url(#fd-hatch)" /></>}
    </svg>
  );
}

function Visual({ f }: { f: FindingView }) {
  const t = useT();
  if (f.widths) return <WidthDrawing open={f.widths.open} chair={f.widths.chair} label={t('v4.hm.f.alt', { open: f.widths.open, chair: f.widths.chair })} />;
  return f.kind === 'task' ? <TaskIcon f={f} />
    : <StepIllustration kind={f.kind === 'instr' ? 'review' : f.kind === 'whatif' || f.kind === 'step' ? 'home' : 'routes'} size={44} />;
}
function TaskIcon({ f }: { f: FindingView }) {
  const m = useApp((s) => s.households[s.active].tasks.find((k) => k.id === f.item.taskId)?.start ?? 0);
  return <PeriodIcon kind={periodOf(m)} size={40} />;
}

/** One finding: a small drawing, a short title, one result line, one next action. Everything technical sits under View details. */
export function FindingSummary({ f, n, selected, onSelect, m }: { f: FindingView; n: number | null; selected: boolean; onSelect: () => void; m: Model }) {
  const lang = useLang(); const t = useT(), router = useRouter(), st = useApp.getState(), role = useApp((s) => s.role), ui = useUi();
  const { item } = f, { h } = m;
  const notes = h.notes.filter((x) => x.itemId === item.id), clar = h.clarifications.filter((c) => c.itemId === item.id);
  const reviewed = h.reviewed[item.id], flagged = h.flagged[item.id];
  const go = () => {
    const g = f.go;
    if (g.route) st.setRoute(g.route);
    if (g.room) st.selectRoom(g.room);
    if (g.object) st.selectObject(g.object);
    if (g.minute != null) st.setMinute(g.minute);
    if (f.group === 'home') { ui.setDims(true); emit('measurements-viewed'); }
    router.push(g.href);
  };
  return (
    <article className="fd" data-selected={selected} id={`fd-${item.id}`} data-testid={`item-${item.id}`} aria-labelledby={`fdt-${item.id}`}>
      <div className="fd-vis" aria-hidden={f.widths ? undefined : true}><Visual f={f} /></div>
      <div className="fd-body">
        <h3 className="fd-title" id={`fdt-${item.id}`}>
          <button type="button" aria-pressed={selected} onClick={onSelect}>{n != null && <span className="fd-n" aria-hidden="true">{n}</span>}{f.title}</button>
        </h3>
        <p className="fd-result">{trMsg(f.result, lang)}</p>
        {(reviewed || flagged) && <p className="small muted">{reviewed ? t('v4.hm.rv.reviewedBy', { by: reviewed.by }) : t('v4.hm.rv.flagged')}</p>}
        <div className="row fd-act"><button className="btn sm" onClick={go}>{f.cta}</button></div>
        <details className="fd-more">
          <summary>{t('v4.hm.rv.details')}</summary>
          <dl className="kv">
            <dt>{t('v4.hm.rv.status')}</dt><dd><LabelTag label={item.label} /></dd>
            {item.original && <><dt>{t('v4.hm.rv.recorded')}</dt><dd>{item.original}</dd></>}
            {item.measured && <><dt>{t('v4.hm.rv.modeled')}</dt><dd>{item.measured}</dd></>}
          </dl>
          <p className="small">{trMsg(item.detail, lang)}</p>
          {item.permanent && <p className="small muted">{trMsg('Architectural. It stays until the measured geometry changes. Any change is a hypothetical scenario for professional review.', lang)}</p>}
          {(notes.length > 0 || clar.length > 0) && (
            <ul className="stack small fd-notes">
              {notes.map((x) => <li key={x.id}><b>{x.author}</b> <span className="faint">{when(x.at)}</span><br />{x.text}</li>)}
              {clar.map((c) => <li key={c.id}><b>{c.by}</b> <span className="faint">{when(c.at)}</span><br />{c.text}</li>)}
            </ul>
          )}
          <button className="btn quiet sm" aria-pressed={!!flagged} disabled={!can(role, 'flag-item')} title={whyNot(role, 'flag-item') ?? undefined} onClick={() => st.toggleFlag(item.id)}>{flagged ? t('v4.hm.rv.flagged') : t('v4.hm.rv.flag')}</button>
        </details>
      </div>
    </article>
  );
}
