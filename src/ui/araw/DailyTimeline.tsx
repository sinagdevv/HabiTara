'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CareTask } from '@/domain/care-seed';
import { fmtRange } from '@/domain/care-seed';
import { DAY, minuteAt, segments } from '@/domain/schedule';
import { PeriodIcon, periodOf, type PeriodKey } from '../diagrams';
import { useT } from '@/i18n';
import { useName } from '@/i18n/useName';
import { layoutLanes } from './lanes';
import { hourLabel } from './time';
import '../araw.css';

export type EventStatus = 'needs' | 'ok' | 'none';
export interface DailyTimelineProps {
  tasks: CareTask[];
  /** minute-of-day where the 24 hours begin (the homecoming minute) */
  dayStart: number;
  /** minutes since dayStart, 0..1439 */
  offset: number;
  selectedId: string | null;
  status: (t: CareTask) => EventStatus;
  onScrub: (offset: number) => void;
  onSelect: (id: string) => void;
  valueText: string;
}

const LANE = 32, MAX_PX = 560;
let ctx: CanvasRenderingContext2D | null | undefined;
/** Width of a label in CSS px, measured with the real font once it has loaded (estimated otherwise). */
function textWidth(s: string): number {
  try {
    ctx ??= document.createElement('canvas').getContext('2d');
    if (ctx) { const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1; ctx.font = `700 ${14 * k}px "Manrope Variable", Manrope, system-ui, sans-serif`; return ctx.measureText(s).width; }
  } catch { /* fall through */ }
  return s.length * 8.4;
}

const statusKey: Record<EventStatus, string> = { needs: 'v4.dy.needs', ok: 'v4.dy.covered', none: 'v4.dy.noHelp' };

/** A continuous 24 hour axis with period icons, clock labels and activities in separate lanes. Drag or use the slider to move the clock. */
export function DailyTimeline({ tasks, dayStart, offset, selectedId, status, onScrub, onSelect, valueText }: DailyTimelineProps) {
  const t = useT(); const N = useName();
  const root = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = root.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(200, el.clientWidth)));
    ro.observe(el); setW(Math.max(200, el.clientWidth));
    return () => ro.disconnect();
  }, []);
  const ppm = (w || 640) / DAY, narrow = w > 0 && w < MAX_PX;     // w is 0 until measured, so server and first client render agree
  const px = (m: number) => m * ppm;

  const layout = useMemo(() => {
    const items = tasks.flatMap((k) => segments(k.start, k.start + k.duration, dayStart).map(([a, b], i) => ({ id: i ? `${k.id}~${i}` : k.id, a, b, labelMin: i || narrow ? 0 : (textWidth(N(k.title)) + 14) / ppm })));   // narrow: only the picked activity is labelled, so labels cannot collide
    return layoutLanes(items, narrow ? 2 : 3, { minBar: (narrow ? 20 : 12) / ppm, groupMin: (textWidth(t('v4.dy.group', { n: 9 })) + 14) / ppm });
  }, [tasks, dayStart, ppm, narrow, t]);
  const byId = new Map(tasks.map((k) => [k.id, k]));
  const taskOf = (pid: string) => byId.get(pid.split('~')[0])!;

  // period bands, hour ticks
  const bands = useMemo(() => {
    const out: { key: PeriodKey; a: number; b: number }[] = [];
    for (let o = 0; o < DAY; o++) { const k = periodOf(minuteAt(o, dayStart)), l = out[out.length - 1]; if (l && l.key === k) l.b = o + 1; else out.push({ key: k, a: o, b: o + 1 }); }
    return out;
  }, [dayStart]);
  const ticks = useMemo(() => { const out: number[] = []; for (let o = (60 - (dayStart % 60)) % 60; o < DAY; o += 60) out.push(o); return out; }, [dayStart]);
  const major = narrow ? 6 : 3;

  const scrubAt = (clientX: number) => {
    const r = root.current!.getBoundingClientRect();
    onScrub(Math.max(0, Math.min(DAY - 1, Math.round(((clientX - r.left) / r.width) * DAY / 5) * 5)));
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    e.currentTarget.setPointerCapture(e.pointerId); scrubAt(e.clientX);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrubAt(e.clientX); };

  const laneH = layout.laneCount * LANE;
  const btn = (key: string, a: number, b: number, lane: number, label: { at: number; text: string } | null, sel: boolean, st: EventStatus, aria: string, onClick: () => void, grouped = false) => {
    const x0 = px(label ? Math.min(a, label.at) : a), x1 = px(label ? Math.max(b, label.at + (textWidth(label.text) + 14) / ppm) : b);
    return (
      <button key={key} type="button" className={`dtl-ev ${st}${sel ? ' sel' : ''}${grouped ? ' grp' : ''}`} style={{ left: x0, width: Math.max(12, x1 - x0), top: lane * LANE, height: LANE }}
        aria-pressed={sel} aria-label={aria} onClick={onClick}>
        {label && <span className="dtl-lb" style={{ left: px(label.at) - x0 }}>{label.text}</span>}
        <span className="dtl-bar" style={{ left: px(a) - x0, width: Math.max(12, px(b) - px(a)) }} />
      </button>
    );
  };

  if (!w) return <div className="dtl" ref={root} data-testid="daily-timeline" style={{ minHeight: 150 }} />;
  return (
    <div className="dtl" ref={root} data-testid="daily-timeline">
      <div className="dtl-lanes" style={{ height: laneH }} onPointerDown={down} onPointerMove={move}>
        {layout.placed.map((p) => {
          const k = taskOf(p.id), st = status(k), range = fmtRange(k.start, k.start + k.duration);
          const mine = !narrow ? p.labelled : selectedId === k.id && !p.id.includes('~');
          const at = narrow ? Math.max(0, Math.min(p.bar[0], DAY - (textWidth(N(k.title)) + 14) / ppm)) : p.labelAt;
          return btn(p.id, p.bar[0], p.bar[1], p.lane, mine ? { at, text: N(k.title) } : null, selectedId === k.id, st, `${range}, ${N(k.title)}, ${t(statusKey[st])}`, () => onSelect(k.id));
        })}
        {layout.groups.map((g) => {
          const ks = [...new Set(g.ids.map((i) => taskOf(i)))];
          const label = t(ks.length === 1 ? 'v4.dy.group.one' : 'v4.dy.group', { n: ks.length }), sel = ks.some((k) => k.id === selectedId);
          return btn(`g${g.a}`, g.a, g.b, g.lane, { at: g.a, text: label }, sel, ks.some((k) => status(k) === 'needs') ? 'needs' : 'ok', `${label}: ${ks.map((k) => `${fmtRange(k.start, k.start + k.duration)} ${N(k.title)}`).join('; ')}`, () => onSelect((ks.find((k) => k.id === selectedId) ? ks[(ks.findIndex((k) => k.id === selectedId) + 1) % ks.length] : ks[0]).id), true);
        })}
      </div>
      <div className="dtl-axis">
        {bands.map((b) => (
          <span key={`${b.key}${b.a}`} className="dtl-band" style={{ left: px(b.a), width: px(b.b - b.a) }}>
            {b.b - b.a >= 90 && <PeriodIcon kind={b.key} size={20} />}
          </span>
        ))}
        {ticks.map((o) => { const hr = Math.round((dayStart + o) / 60) % 24, big = hr % major === 0; return (
          <span key={o} className={`dtl-tick${big ? ' big' : ''}`} style={{ left: px(o) }}>{big && px(o) > 40 && px(o) < w - 20 && <span>{hourLabel(dayStart + o)}</span>}</span>
        ); })}
        <span className="dtl-start">{hourLabel(dayStart)}</span>
        <input type="range" className="dtl-slider" min={0} max={DAY - 1} step={5} value={Math.max(0, Math.min(DAY - 1, Math.round(offset / 5) * 5))}
          onChange={(e) => onScrub(Number(e.target.value))} aria-label={t('araw.timeOfDay')} aria-valuetext={valueText} data-testid="time-slider" />
      </div>
      <span className="dtl-now" style={{ left: px(offset) }} aria-hidden="true" />
    </div>
  );
}

