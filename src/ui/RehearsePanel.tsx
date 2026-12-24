'use client';
import './rehearse.css';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';
import { usePrefs, fmtLen } from '@/store/prefs';
import { ROUTES, routeDef } from '@/domain/route';
import { HOUSE, openingById, furnitureById } from '@/domain/house';
import { can, whyNot } from '@/domain/permissions';
import { equipmentState } from '@/domain/equipment';
import { hypotheticalRows } from '@/domain/whatif';
import type { Obstruction } from '@/domain/types';
import { useView } from '@/spatial/view';
import { emit } from '@/store/events';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { useModel } from './useModel';
import { Icon } from './Icon';
import { WhatIf } from './WhatIf';
import { RouteMenu } from './lakbay/RouteMenu';
import { RoutePreview } from './lakbay/RoutePreview';
import { LkFigure } from './lakbay/Figure';
import { useJourney } from './lakbay/useJourney';
import { cm, figureOf } from './lakbay/derive';
import { routeParts, routeTitle, statusKey } from './lakbay/text';

export function RehearsePanel() {
  const t = useT(); const N = useName();
  const m = useModel(), { h, route } = m;
  const ui = useUi(), units = usePrefs((s) => s.units), lang = usePrefs((s) => s.lang), role = useApp((s) => s.role);
  const st = useApp.getState();
  const choice = useView((s) => s.layoutChoice), setChoice = useView((s) => s.setLayoutChoice);
  const [alt, setAlt] = useState(false);
  const [menuSignal, setMenuSignal] = useState(0);
  const eq = equipmentState(h.profile.equipment, h.assumptions);
  const items = m.items.filter((i) => route && i.routeIds.includes(route.routeId));
  const first: Obstruction | undefined = route?.obstructions.find((o) => o.kind !== 'start' && o.kind !== 'destination') ?? route?.obstructions[0];
  const send = useView.getState().send;
  const def = routeDef(h.routeId);
  const title = routeTitle(t, def), parts = routeParts(t, def);
  const chair = eq.kind === 'ok' ? eq.chair : null;
  const blockedEq = eq.kind !== 'ok';
  const canPlay = !!route && route.path.length > 0 && route.status !== 'unsupported' && route.status !== 'review' && !(route.status === 'measurement' && blockedEq);
  const played = ui.playToken > 0 && !ui.playing;
  const jr = useJourney(route, ui.playing, ui.paused, ui.playToken);
  const roomNow = HOUSE.rooms.find((r) => r.id === jr.room);
  const roomName = roomNow ? (t(`v4.lk.e.${roomNow.id}`).startsWith('v4.lk.') ? roomNow.name : t(`v4.lk.e.${roomNow.id}`)) : '';
  const rows = hypotheticalRows(HOUSE, h.structural, h.assumptions, h.profile.equipment.width);

  const begin = () => {
    if (!route || !canPlay) return;
    setAlt(false);
    send({ kind: 'point', x: route.from.x, y: route.from.y, span: 440 });
    ui.stopPlay();
    setTimeout(() => ui.play(), 600);
  };
  const inspect = (o?: Obstruction) => {
    const ob = o ?? first; if (!ob) return;
    ui.setDims(true);
    send({ kind: 'point', x: ob.at.x, y: ob.at.y, span: 260 });
    const f = ob.furnitureIds[0]; if (f) st.selectObject(f);
    emit('measurements-viewed');
  };
  const flagged = items.length > 0 && items.every((i) => h.flagged[i.id]);
  const flag = () => {
    items.forEach((i) => { if (!h.flagged[i.id]) st.toggleFlag(i.id); });
    const it = items[0];
    if (it && !h.concerns.some((c) => c.itemId === it.id)) st.addConcern({ title: it.title, detail: it.detail, itemId: it.id });
  };
  const askTeam = () => { st.addTeamQuestion(t('v4.lk.q', { route: title })); st.say(t('lakbay.q.added')); };
  const choices = [{ id: 'current', label: t('lakbay.layout.current') }, { id: 'original', label: t('lakbay.layout.original') }, ...h.proposals.map((p) => ({ id: p.id, label: p.title }))];
  const showChoice = choices.length > 2 || Object.keys(h.layout).some((k) => { const f = furnitureById(k); const p = h.layout[k]; return f && (f.home.x !== p.x || f.home.y !== p.y || f.home.rot !== p.rot); });
  const setRoute = (id: string) => { st.setRoute(id); ui.stopPlay(); setAlt(false); };
  const another = () => setMenuSignal((n) => n + 1);

  const fig = first ? figureOf(first) : null;
  const names = first ? first.furnitureIds.map((f) => N(furnitureById(f)?.label ?? '')).filter(Boolean) : [];
  const headline = !fig ? t('v4.lk.blocked') : fig.type === 'gap' ? t('v4.lk.tooNarrow', { cm: cm(fig.diffCm) }) : fig.type === 'step' ? t('v4.lk.tooHigh', { cm: cm(fig.diffCm) }) : t('v4.lk.noTurn');
  const explain = !fig ? '' : fig.type === 'gap' ? (fig.kind === 'doorway' ? t('v4.lk.x.door') : t('v4.lk.x.gap', { items: names.map((n) => n.toLowerCase()).join(' + ') })) : fig.type === 'step' ? t('v4.lk.x.step') : t('v4.lk.x.turn', { need: cm(fig.neededCm), avail: cm(fig.availableCm) });
  const needsMeasure = !!route && (route.status === 'unsupported' || (route.status === 'measurement' && blockedEq));
  const result = route?.status;
  const stage = ui.playing ? 'B' : !route ? 'A' : result === 'obstructed' ? (played ? 'C' : 'A') : result === 'available' ? (played ? 'D' : 'A') : result === 'measurement' && !blockedEq ? (played ? 'M' : 'A') : result === 'noroute' || result === 'review' || needsMeasure ? 'S' : 'A';
  const real = route ? route.obstructions.filter((o) => o.kind !== 'start' && o.kind !== 'destination') : [];

  // the collapsed phone sheet keeps the one action that matters in reach
  const primaryLabel = ui.playing ? (ui.paused ? t('lakbay.resume') : t('lakbay.pause')) : ui.playToken && stage !== 'A' ? t('v4.lk.replay') : t('v4.lk.begin');
  const beginRef = useRef(begin); beginRef.current = begin;
  useEffect(() => {
    const u = useUi.getState();
    u.setPrimary({ label: primaryLabel, icon: ui.playing ? (ui.paused ? 'play' : 'pause') : 'play', disabled: !ui.playing && !canPlay, run: () => { const x = useUi.getState(); if (x.playing) x.pause(!x.paused); else beginRef.current(); } });
    return () => useUi.getState().setPrimary(null);
  }, [primaryLabel, ui.playing, ui.paused, canPlay]);

  const playBtn = !ui.playing && (
    <button className={stage === 'A' ? 'btn' : 'btn quiet'} onClick={begin} disabled={!canPlay} data-testid="run-route"><Icon name={ui.playToken ? 'retry' : 'play'} size={16} />{ui.playToken && stage !== 'A' ? t('v4.lk.replay') : t('v4.lk.begin')}</button>
  );

  return (
    <div className="lk-root">
      <h2 className="sr">{t('nav.lakbay')}</h2>
      <RouteMenu routes={ROUTES} results={m.routes} current={h.routeId} onPick={setRoute} signal={menuSignal} />

      <p className="lk-equip small" data-testid="equipment-line">
        <b>{chair ? t('v4.lk.chair', { w: chair.width, l: chair.length }) : t('v4.lk.chairNone')}</b>
        <span className="muted"> · {t(`v4.lk.st.${h.profile.equipment.status}`)}</span>{' '}
        <Link href="/profile" className="btn link sm">{t('v4.lk.edit')}</Link>
      </p>
      {HOUSE.partial && <p className="small muted">{t('v4.lk.partial')}</p>}

      {showChoice && (
        <div role="radiogroup" aria-label={t('v4.lk.layout')} className="lk-layouts">
          {choices.map((c) => <button key={c.id} role="radio" aria-checked={(m.layoutChoice || 'current') === c.id} className="btn sm quiet" onClick={() => { setChoice(c.id); ui.stopPlay(); }}>{c.label}</button>)}
        </div>
      )}
      {choice !== 'current' && <p className="small muted" role="status">{t('v4.lk.layoutNote', { name: choices.find((c) => c.id === choice)?.label ?? '' })}</p>}

      <section className={`lk-card s-${stage}`} aria-live="polite" data-testid="route-result" data-tour="result" data-stage={stage}>
        {!route && <p className="muted">{t('v4.lk.s.calc')}</p>}

        {route && stage === 'A' && (
          <>
            <h3 className="lk-h">{title}</h3>
            <RoutePreview route={route} label={parts ? t('v4.lk.previewAlt', parts) : title} />
            <div className="lk-acts">{playBtn}<button className="btn link" onClick={another}>{t('v4.lk.another')}</button></div>
          </>
        )}

        {route && stage === 'B' && (
          <>
            <h3 className="lk-h">{title}</h3>
            <div className="lk-prog" role="progressbar" aria-label={t('v4.lk.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={jr.pct}><i style={{ width: `${jr.pct}%` }} /></div>
            <p className="lk-now">{ui.paused ? t('v4.lk.paused') : t('v4.lk.moving')}{roomName ? <span className="muted"> · {t('v4.lk.in', { room: roomName })}</span> : null}</p>
            <div className="lk-acts">
              {!ui.paused && <button className="btn" onClick={() => ui.pause(true)}><Icon name="pause" size={16} />{t('lakbay.pause')}</button>}
              {ui.paused && <button className="btn" onClick={() => ui.pause(false)}><Icon name="play" size={16} />{t('lakbay.resume')}</button>}
            </div>
          </>
        )}

        {route && stage === 'C' && (
          <>
            <p className="lk-kick">{title}</p>
            <strong className="lk-head" data-testid="obstruction-headline">{headline}</strong>
            {fig && <div className="lk-fig"><LkFigure fig={fig} chair={chair} names={names} whatIf={rows.length > 0} replayKey={ui.playToken} /></div>}
            <p data-testid="obstruction-message">{explain}</p>
            <div className="lk-acts">
              <button className="btn" onClick={() => setAlt((a) => !a)} aria-expanded={alt}>{t('v4.lk.explore')}</button>
              {items[0] && <button className="btn quiet" aria-pressed={flagged} onClick={flag} disabled={!can(role, 'flag-item')} title={whyNot(role, 'flag-item') ?? undefined} data-testid="flag-route">{flagged ? <><Icon name="check" size={16} />{t('v4.lk.added')}</> : t('v4.lk.add')}</button>}
            </div>
            {items[0] && !can(role, 'flag-item') && <p className="small muted">{whyNot(role, 'flag-item')}</p>}
            <p className="lk-limit small">{t('v4.lk.limit')}</p>
            {alt && (
              <div className="lk-alt">
                {first?.kind === 'furniture-gap' && (
                  <>
                    <p className="small">{t('v4.lk.alt.furn')}</p>
                    <div className="row">
                      {first.furnitureIds.filter((f) => furnitureById(f)?.movable).map((f) => <button key={f} className="btn sm" onClick={() => { st.selectObject(f); send({ kind: 'point', x: first.at.x, y: first.at.y, span: 360 }); }} disabled={!can(role, 'move-furniture')}>{t('v4.lk.alt.pick', { item: furnitureById(f)!.label.toLowerCase() })}</button>)}
                      <Link href="/plan" className="btn quiet sm">{t('v4.lk.alt.plan')}</Link>
                    </div>
                    {!can(role, 'move-furniture') && <p className="small muted">{whyNot(role, 'move-furniture')}</p>}
                  </>
                )}
                {first?.kind === 'doorway' && <p className="small">{t('v4.lk.alt.door')}</p>}
                {first?.kind === 'step' && <p className="small">{t('v4.lk.alt.step')}</p>}
                {first?.kind === 'turning' && <><p className="small">{t('v4.lk.alt.turn')}</p><button className="btn link sm" onClick={askTeam}>{t('common.askTeam')}</button></>}
                {(first?.kind === 'doorway' || first?.kind === 'step') && <Link href="/plan" className="btn quiet sm">{t('v4.lk.alt.plan')}</Link>}
              </div>
            )}
            <details className="lk-det">
              <summary>{t('v4.lk.details')}</summary>
              <ul className="list tight">
                {real.map((o) => {
                  const op = o.openingId ? openingById(o.openingId) : null;
                  const f = figureOf(o);
                  return (
                    <li key={o.id}>
                      <div className="row sp"><b className="small">{o.kind === 'doorway' ? N(op?.label ?? '') : o.kind === 'step' ? t('v4.lk.front') : o.kind === 'furniture-gap' ? o.furnitureIds.map((x) => N(furnitureById(x)?.label ?? '')).join(' + ') : t('v4.lk.turning')}</b>
                        <span className="tag" style={{ borderColor: o.permanent ? 'var(--terra)' : 'var(--honey)' }}>{o.permanent ? t('v4.lk.permanent') : t('v4.lk.movable')}</span></div>
                      <dl className="kv">
                        {f?.type === 'step' ? <><dt>{t('v4.lk.m.maxStep')}</dt><dd>{fmtLen(o.clearCm, units)}</dd><dt>{t('v4.lk.m.step')}</dt><dd>{fmtLen(o.requiredCm, units)}</dd></>
                          : f?.type === 'turn' ? <><dt>{t('v4.lk.m.turnHave')}</dt><dd>{fmtLen(o.clearCm, units)}</dd><dt>{t('v4.lk.m.turnNeed')}</dt><dd>{fmtLen(o.requiredCm, units)}</dd></>
                          : <><dt>{o.kind === 'doorway' ? t('v4.lk.m.opening') : t('v4.lk.m.gap')}</dt><dd>{fmtLen(o.clearCm, units)}</dd><dt>{t('v4.lk.m.chair')}</dt><dd>{fmtLen(o.requiredCm, units)}</dd></>}
                        <dt>{t('v4.lk.m.diff')}</dt><dd style={{ color: 'var(--terra-ink)' }}>{fmtLen(o.shortfallCm, units)}</dd>
                      </dl>
                      {o.permanent && <p className="small muted">{t('v4.lk.fixedNote')}</p>}
                      {lang === 'en' && <p className="small muted">{o.message}</p>}
                      <button className="btn link sm" onClick={() => inspect(o)}>{t('v4.lk.inspect')}</button>
                    </li>
                  );
                })}
              </ul>
              {chair && <p className="small muted">{t('v4.lk.assume', { w: fmtLen(chair.width, units), l: fmtLen(chair.length, units), status: t(`v4.lk.st.${h.profile.equipment.status}`) })}</p>}
            </details>
            <div className="lk-acts">{playBtn}<button className="btn link" onClick={another}>{t('v4.lk.another')}</button></div>
          </>
        )}

        {route && stage === 'D' && (
          <>
            <p className="lk-kick">{title}</p>
            <strong className="lk-head ok">{t('v4.lk.d.title')}</strong>
            <p className="muted">{t('v4.lk.d.next')}</p>
            <div className="lk-acts"><button className="btn" onClick={another}>{t('v4.lk.another')}</button>{playBtn}
              {items[0] && <button className="btn link" aria-pressed={flagged} onClick={flag} disabled={!can(role, 'flag-item')} title={whyNot(role, 'flag-item') ?? undefined} data-testid="flag-route">{flagged ? t('v4.lk.added') : t('v4.lk.add')}</button>}</div>
          </>
        )}

        {route && stage === 'M' && (
          <>
            <p className="lk-kick">{title}</p>
            <strong className="lk-head warn">{t('v4.lk.s.missing')}</strong>
            <p>{t('v4.lk.turn.body')}</p>
            <div className="lk-acts"><button className="btn" onClick={another}>{t('v4.lk.another')}</button>{playBtn}</div>
          </>
        )}

        {route && stage === 'S' && (
          <>
            <p className="lk-kick">{title}</p>
            <strong className="lk-head warn" data-testid={route.status === 'measurement' ? 'missing-measurements' : undefined}>{t(statusKey(route))}</strong>
            <p>{route.status === 'noroute' ? t('v4.lk.noroute.body') : route.status === 'review' ? t('v4.lk.review.body') : route.status === 'unsupported' ? t('v4.lk.unsupported.body') : t('v4.lk.missing.body')}</p>
            {needsMeasure && (
              <div className="lk-acts" data-testid="measurement-actions">
                {route.status === 'measurement' && <Link href="/profile" className="btn">{t('common.addMeasurement')}</Link>}
                <button className="btn quiet sm" onClick={() => { st.setEquipment({ status: 'unknown' }); st.say(t('lakbay.savedUnknown')); }}>{t('common.saveUnknown')}</button>
                <button className="btn link sm" onClick={askTeam}>{t('common.askTeam')}</button>
              </div>
            )}
            <div className="lk-acts">{playBtn}<button className="btn link" onClick={another}>{t('v4.lk.another')}</button></div>
          </>
        )}

        {route && stage !== 'A' && stage !== 'B' && stage !== 'C' && <p className="lk-limit small">{t('v4.lk.limit')}</p>}
      </section>

      <WhatIf />
      <span className="sr">{HOUSE.walls.length} walls</span>
    </div>
  );
}
