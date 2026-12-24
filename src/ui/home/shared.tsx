'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { baselineLayout, compileCached, defaultStructural, HOUSE, openingById } from '@/domain/house';
import { useView } from '@/spatial/view';
import type { PlanSpec } from '@/domain/plan';
import { parseLength, showLength, type LenUnit } from '@/domain/measureGuide';
import { useT } from '@/i18n';

/** A length field that takes cm or m, validates on commit (blur or Enter) and reports the reason a value was refused. */
export function LenField({ label, cm, unit, onCommit, disabled, hint, hideLabel }: { label: string; cm: number; unit: LenUnit; onCommit: (cm: number) => string | null; disabled?: boolean; hint?: string; hideLabel?: boolean }) {
  const t = useT();
  const [text, setText] = useState(showLength(cm, unit)), [err, setErr] = useState<string | null>(null);
  useEffect(() => { setText(showLength(cm, unit)); setErr(null); }, [cm, unit]);
  const commit = () => {
    const v = parseLength(text, unit);
    if (v == null) { setErr(t('home.err.number')); return; }
    if (v === cm) { setErr(null); return; }
    const r = onCommit(v);
    setErr(r); if (r) setText(showLength(cm, unit));
  };
  return (
    <label className="hm-field"><span className={hideLabel ? "sr" : undefined}>{label}</span>
      <span className="hm-len"><input type="text" inputMode="decimal" value={text} disabled={disabled} aria-invalid={!!err} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} /><b style={{ alignSelf: 'center' }} aria-hidden="true">{unit}</b></span>
      {hint && <small className="faint">{hint}</small>}
      {err && <span className="hm-err" role="alert">{err} {t('home.kept')}</span>}
    </label>
  );
}

/** Put a new plan into the active household. A demonstration is copied first: demonstration homes are never overwritten. */
export function applyPlan(plan: PlanSpec, kind: 'custom' | 'quick') {
  const st = useApp.getState();
  if (st.households[st.active].meta.kind === 'demo') { const id = st.duplicateHousehold(st.active); if (!id) return; st.selectHousehold(id); }
  st.patch((h) => ({
    ...h, meta: { ...h.meta, kind }, plan, layout: baselineLayout(compileCached(plan)), structural: defaultStructural(),
    past: [...h.past, { layout: h.layout, structural: h.structural, plan: h.plan }].slice(-60), future: [],
    selectedRoom: null, selectedObject: null, proposals: [], activeProposal: null, rehearsed: {}, routeId: plan.routes[0]?.id ?? '',
  }));
}

/** Ask before applying. For a demonstration the wording says a copy is made. */
export function confirmApply(plan: PlanSpec, kind: 'custom' | 'quick', t: ReturnType<typeof useT>, extra?: string) {
  const demo = useApp.getState().households[useApp.getState().active].meta.kind === 'demo';
  useUi.getState().ask({
    title: demo ? t('home.tpl.copyTitle') : t('home.tpl.replaceTitle'),
    body: `<p>${demo ? t('home.tpl.copyBody') : extra ?? t('home.tpl.replaceBody')}</p>`,
    action: demo ? t('home.tpl.copyAction') : t('home.tpl.replace'),
    run: () => applyPlan(plan, kind),
  });
}

/** Select a doorway (or clear it) and bring the camera to it. A doorway belongs to the room it opens from, so that room is selected with it. */
export function selectDoor(id: string | null, room?: string) {
  const st = useApp.getState(), v = useView.getState();
  if (!id) { v.setDoor(null); return; }
  const h = st.households[st.active], op = h.plan.openings.find((o) => o.id === id);
  if (op && h.selectedRoom !== op.a && h.selectedRoom !== op.b) st.selectRoom((room ?? op.a) as never);
  st.selectObject(null);
  v.setDoor(id);
  const o = openingById(id), w = o && HOUSE.walls.find((x) => x.id === o.wallId);
  if (o && w) { const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1; v.send({ kind: 'point', x: w.a.x + ((w.b.x - w.a.x) / len) * o.at, y: w.a.y + ((w.b.y - w.a.y) / len) * o.at, span: 800 }); }
}
