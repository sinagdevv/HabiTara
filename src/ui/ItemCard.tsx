'use client';
import { useLang } from '@/i18n';
import { trMsg } from '@/i18n/names';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { can, whyNot } from '@/domain/permissions';
import type { ReviewItem } from '@/domain/findings';
import { useView } from '@/spatial/view';
import { emit } from '@/store/events';
import { roomById } from '@/domain/house';
import type { Model } from './useModel';
import { LabelTag } from './kit';

export const when = (at: number) => new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** One finding, with everything the family or the care team can do with it. No score, no approval: items, notes, who looked. */
export function ItemCard({ item, m, where = 'family' }: { item: ReviewItem; m: Model; where?: 'family' | 'clinical' }) {
  const lang = useLang();
  const { h } = m, st = useApp.getState(), role = useApp((s) => s.role), router = useRouter(), ui = useUi();
  const [note, setNote] = useState(''), [ask, setAsk] = useState('');
  const notes = h.notes.filter((n) => n.itemId === item.id), clar = h.clarifications.filter((c) => c.itemId === item.id);
  const reviewed = h.reviewed[item.id], flagged = h.flagged[item.id];

  const show = () => {
    if (item.routeIds[0]) st.setRoute(item.routeIds[0]);
    if (item.room) st.selectRoom(item.room);
    if (item.objectIds[0]) st.selectObject(item.objectIds[0]);
    ui.setDims(true); emit('measurements-viewed');
    const r = item.routeIds[0] ? m.routes[item.routeIds[0]] : null, o = r?.obstructions[0];
    if (where === 'clinical') { if (o) useView.getState().send({ kind: 'point', x: o.at.x, y: o.at.y, span: 300 }); }
    else router.push('/rehearse');
  };

  return (
    <article className="sect" aria-labelledby={`it-${item.id}`} data-testid={`item-${item.id}`}>
      <div className="row sp" style={{ alignItems: 'flex-start' }}>
        <h3 className="h3" id={`it-${item.id}`} style={{ flex: 1, minWidth: '12rem' }}>{item.title}</h3>
        <div className="row" style={{ gap: '.3rem' }}><LabelTag label={item.label} />{reviewed && <span className="tag ok">Reviewed by {reviewed.by}</span>}{flagged && <span className="tag warn">Flagged by the family</span>}</div>
      </div>
      <p className="small" style={{ margin: '.35rem 0' }}>{trMsg(item.detail, lang)}</p>
      {(item.original || item.measured) && <dl className="kv" style={{ maxWidth: '26rem' }}>{item.original && <><dt>Original</dt><dd>{item.original}</dd></>}{item.measured && <><dt>Modeled</dt><dd>{item.measured}</dd></>}</dl>}
      {item.permanent && <p className="small muted" style={{ marginTop: '.4rem' }}>{trMsg('Architectural. It stays until the measured geometry changes. Any change is a hypothetical scenario for professional review.', lang)}</p>}
      <div className="row" style={{ marginTop: '.7rem', gap: '.2rem .9rem' }}>
        {(item.routeIds.length > 0 || item.room) && <button className="btn link sm" onClick={show}>{where === 'clinical' ? 'Inspect in the home' : 'See it in the home'}</button>}
        {where === 'family' && <button className="btn link sm" aria-pressed={!!flagged} disabled={!can(role, 'flag-item')} title={whyNot(role, 'flag-item') ?? undefined} onClick={() => st.toggleFlag(item.id)}>{flagged ? 'Flagged for the care team ✓' : 'Flag for the care team'}</button>}
        {where === 'clinical' && <button className="btn link sm" aria-pressed={!!reviewed} disabled={!can(role, 'mark-reviewed')} onClick={() => st.toggleReviewed(item.id)} data-testid={`reviewed-${item.id}`}>{reviewed ? `Reviewed by ${reviewed.by} ✓ (undo)` : 'Mark as reviewed'}</button>}
      </div>
      {(notes.length > 0 || clar.length > 0) && (
        <ul className="stack small" style={{ margin: '.8rem 0 0', paddingLeft: '.9rem', borderLeft: '2px solid var(--line-2)' }}>
          {notes.map((n) => <li key={n.id}><b>{n.author}</b> <span className="faint">{when(n.at)}</span><br />{n.text}</li>)}
          {clar.map((c) => <li key={c.id}><b>{c.by}</b> asks for clarification <span className="faint">{when(c.at)}</span><br />{c.text}</li>)}
        </ul>
      )}
      {where === 'clinical' && can(role, 'add-note') && (
        <div className="stack" style={{ marginTop: '.8rem' }}>
          <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); st.addNote(item.id, note); setNote(''); }}>
            <label className="sr" htmlFor={`n-${item.id}`}>Review note</label>
            <input id={`n-${item.id}`} type="text" placeholder="Add a review note (attributed to you)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn quiet sm" type="submit" disabled={!note.trim()}>Add note</button>
          </form>
          <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); st.addClarification(item.id, ask); setAsk(''); }}>
            <label className="sr" htmlFor={`c-${item.id}`}>Request clarification</label>
            <input id={`c-${item.id}`} type="text" placeholder="Request a clarification from the family" value={ask} onChange={(e) => setAsk(e.target.value)} />
            <button className="btn quiet sm" type="submit" disabled={!ask.trim()}>Ask</button>
          </form>
        </div>
      )}
      {where === 'clinical' && !can(role, 'add-note') && <p className="small muted" style={{ marginTop: '.6rem' }}>{whyNot(role, 'add-note')}</p>}
    </article>
  );
}
export { roomById };
