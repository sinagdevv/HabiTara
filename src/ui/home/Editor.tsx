'use client';
import { useState } from 'react';
import { useApp, useHousehold } from '@/store/app';
import { useHouse } from '@/store/useHouse';
import { useView } from '@/spatial/view';
import { can } from '@/domain/permissions';
import * as P from '@/domain/plan';
import { CATALOG, newFurniture, addChecked } from '@/domain/furnitureCatalog';
import { showLength, type LenUnit } from '@/domain/measureGuide';
import { floorAreaM2 } from '@/domain/plan';
import type { FurnitureKind } from '@/domain/types';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { Icon } from '../Icon';
import { LenField, selectDoor } from './shared';

const fail = (r: P.PlanEdit): string | null => (r.ok ? null : r.reason);

/** Tahanan's side panel. The model is the main control: this is the compact selector, the selected room's fields, and the full lists behind an expander. */
export function Editor({ unit }: { unit: LenUnit }) {
  const t = useT(), N = useName(), st = useApp.getState();
  const role = useApp((s) => s.role), house = useHouse();
  const h = useHousehold((x) => x), plan = h.plan;
  const door = useView((s) => s.door);
  const [kind, setKind] = useState<FurnitureKind>('chair'), [addErr, setAddErr] = useState<string | null>(null);
  const editable = can(role, 'propose-structural');
  const room = plan.rooms.find((r) => r.id === h.selectedRoom) ?? null;
  const obj = plan.furniture.find((f) => f.id === h.selectedObject) ?? null;
  const edit = (fn: (p: P.PlanSpec) => P.PlanEdit) => fail(st.editPlan(fn));
  const inRoom = (id: string) => plan.furniture.filter((f) => f.room === id && f.collide);
  const doorsOf = (id: string) => plan.openings.filter((o) => o.kind !== 'window' && (o.a === id || o.b === id));
  const size = room ? P.roomSize(room) : null;
  const dims = (w: number, d: number) => `${showLength(w, unit)} × ${showLength(d, unit)} ${unit}`;

  const itemChips = (id: string) => inRoom(id).map((f) => (
    <button key={f.id} className="hm-chip" aria-pressed={h.selectedObject === f.id} onClick={() => st.selectObject(f.id)}>{N(f.label)}{!f.movable && <small>{t('v4.sp.fixed')}</small>}</button>
  ));

  return (
    <div className="hm-ed">
      {!editable && <p className="small muted">{t('home.readonly')}</p>}
      {house.partial && <p className="hm-note small">{t('home.partial')}</p>}

      <div className="hm-chips" role="group" aria-label={t('v4.sp.rooms')} data-tour="rooms">
        {plan.rooms.map((r) => <button key={r.id} className="hm-chip" aria-pressed={h.selectedRoom === r.id} onClick={() => st.selectRoom(h.selectedRoom === r.id ? null : r.id)}>{N(r.name)}</button>)}
      </div>

      {!room && !obj && !door && <p className="muted hm-hint">{t('v4.sp.hint')}</p>}

      {room && size && (
        <section className="hm-sel" aria-label={N(room.name)}>
          <h3 className="h3">{N(room.name)} <span className="faint small num">{dims(size.w, size.d)}{room.illustrative ? ` · ${t('home.illustrative')}` : ''}</span></h3>
          <div className="hm-grid">
            <LenField label={t('home.itemW')} cm={size.w} unit={unit} disabled={!editable} onCommit={(v) => edit((p) => P.setRoomSize(p, room.id, { w: v }))} />
            <LenField label={t('home.itemD')} cm={size.d} unit={unit} disabled={!editable} onCommit={(v) => edit((p) => P.setRoomSize(p, room.id, { d: v }))} />
          </div>

          {doorsOf(room.id).length > 0 && <>
            <h4 className="hm-sub">{t('v4.sp.doors')}</h4>
            {doorsOf(room.id).map((o) => (
              <div key={o.id} className="hm-door">
                <button className="hm-chip" aria-pressed={door === o.id} onClick={() => selectDoor(door === o.id ? null : o.id, room.id)}>{N(o.label)}</button>
                {door !== o.id && <LenField hideLabel label={t('home.doorWidth')} cm={o.width} unit={unit} disabled={!editable} onCommit={(v) => edit((p) => P.setOpening(p, o.id, { width: v }))} />}
              </div>
            ))}
          </>}

          <h4 className="hm-sub">{t('v4.sp.items')}</h4>
          {inRoom(room.id).length ? <div className="hm-chips">{itemChips(room.id)}</div> : <p className="small muted">{t('home.noFurniture')}</p>}

          <details className="hm-more">
            <summary>{t('v4.sp.addItem')}</summary>
            <div className="row" style={{ alignItems: 'end' }}>
              <label className="hm-field" style={{ flex: 1, minWidth: '10rem' }}><span>{t('home.add')}</span>
                <select value={kind} disabled={!editable} onChange={(e) => setKind(e.target.value as FurnitureKind)}>{CATALOG.map((c) => <option key={c.kind} value={c.kind}>{c.label} ({c.w} × {c.d} cm)</option>)}</select></label>
              <button className="btn quiet sm" disabled={!editable} onClick={() => {
                const n = newFurniture(plan, kind, room.id);
                if (!n.ok) { setAddErr(n.reason); return; }
                const r = fail(st.editPlan((p) => addChecked(p, n.def)));
                setAddErr(r); if (!r) st.selectObject(n.def.id);
              }}><Icon name="plus" size={16} />{t('common.add')}</button>
            </div>
            <p className="small faint">{t('home.addHint')}</p>
            {addErr && <p className="hm-err" role="alert">{addErr} {t('home.kept')}</p>}
          </details>

          <details className="hm-more">
            <summary>{t('v4.sp.more')}</summary>
            <RoomName key={room.id + room.name} value={room.name} disabled={!editable} label={t('home.roomName')} onCommit={(v) => edit((p) => P.renameRoom(p, room.id, v))} />
            <p className="small faint">{t('home.narrowHint')}</p>
            {doorsOf(room.id).map((o) => {
              const rg = P.openingRange(plan, o);
              return <LenField key={o.id} label={`${N(o.label)}: ${t('home.doorPos')}`} cm={o.at} unit={unit} disabled={!editable} hint={rg ? t('home.doorRange', { a: `${showLength(rg[0], unit)} ${unit}`, b: `${showLength(rg[1], unit)} ${unit}` }) : undefined} onCommit={(v) => edit((p) => P.setOpening(p, o.id, { at: v }))} />;
            })}
          </details>
        </section>
      )}

      {obj && (
        <section className="hm-sel" aria-label={N(obj.label)}>
          <details className="hm-more">
            <summary>{t('v4.sp.itemMore')}</summary>
            <div className="hm-grid">
              <RoomName key={obj.id + obj.label} value={obj.label} disabled={!editable} label={t('home.itemName')} onCommit={(v) => edit((p) => P.renameFurniture(p, obj.id, v))} />
              <LenField label={t('home.itemW')} cm={obj.w} unit={unit} disabled={!editable} onCommit={(v) => edit((p) => P.setFurnitureSize(p, obj.id, { w: v }))} />
              <LenField label={t('home.itemD')} cm={obj.d} unit={unit} disabled={!editable} onCommit={(v) => edit((p) => P.setFurnitureSize(p, obj.id, { d: v }))} />
            </div>
            {obj.movable && <button className="btn quiet sm" style={{ marginTop: '.6rem' }} disabled={!can(role, 'move-furniture')} onClick={() => st.moveObject(obj.id, { ...obj.home })}>{t('home.original')}</button>}
          </details>
        </section>
      )}

      <details className="hm-more" data-tour="all-rooms">
        <summary>{t('v4.sp.all')} <span className="faint small">· {t('home.area', { n: floorAreaM2(house) })}</span></summary>
        {plan.rooms.map((r) => {
          const s = P.roomSize(r);
          return (
            <div key={r.id} className="hm-all">
              <button className="item-btn" aria-pressed={h.selectedRoom === r.id} onClick={() => st.selectRoom(h.selectedRoom === r.id ? null : r.id)}>
                <span><b>{N(r.name)}</b><small className="num">{dims(s.w, s.d)}{r.illustrative ? ` · ${t('home.illustrative')}` : ''}</small></span><Icon name="right" size={16} />
              </button>
              <div className="hm-chips">{itemChips(r.id)}</div>
            </div>
          );
        })}
      </details>
    </div>
  );
}

/** Text field that commits on blur or Enter. Keyed by its value so it resets after a refused change. */
function RoomName({ value, onCommit, label, disabled }: { value: string; onCommit: (v: string) => string | null; label: string; disabled?: boolean }) {
  const [v, setV] = useState(value), [err, setErr] = useState<string | null>(null);
  const commit = () => { if (v === value) return; const r = onCommit(v); setErr(r); if (r) setV(value); };
  return (
    <label className="hm-field"><span>{label}</span>
      <input type="text" value={v} disabled={disabled} maxLength={40} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
      {err && <span className="hm-err" role="alert">{err}</span>}
    </label>
  );
}
