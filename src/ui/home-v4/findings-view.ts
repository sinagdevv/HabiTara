import type { ReviewItem } from '@/domain/findings';
import type { House, Obstruction, RouteId, RouteResult } from '@/domain/types';
import type { CareTask } from '@/domain/care-seed';
import { fmtTime } from '@/domain/care-seed';
import type { T } from '@/i18n';
import { trName } from '@/i18n/names';
import { usePrefs } from '@/store/prefs';

export type FindingGroup = 'home' | 'day' | 'team';
export type FindingKind = 'doorway' | 'gap' | 'step' | 'turn' | 'spot' | 'missing' | 'noroute' | 'whatif' | 'task' | 'instr';
export interface FindingView {
  item: ReviewItem; group: FindingGroup; kind: FindingKind;
  title: string; result: string; cta: string;
  /** where it is on the plan (cm), when the finding has a place */
  at: { x: number; y: number } | null;
  /** real widths (cm) for the little opening-versus-chair drawing */
  widths: { open: number; chair: number } | null;
  /** where the action leads */
  go: { href: string; route?: RouteId; room?: string; object?: string; minute?: number };
}

export const kindOf = (item: ReviewItem): FindingKind => {
  const id = item.id;
  return id.startsWith('obs:doorway') ? 'doorway' : id.startsWith('obs:gap') ? 'gap' : id.startsWith('obs:step') ? 'step' : id.startsWith('obs:turning') ? 'turn'
    : id.startsWith('obs:') ? 'spot' : id.startsWith('meas:turn') ? 'turn' : id.startsWith('meas:') ? 'missing' : id.startsWith('state:') ? 'noroute'
      : id.startsWith('prop:') ? 'whatif' : id.startsWith('task:') ? 'task' : 'instr';
};
export const groupOf = (k: FindingKind): FindingGroup => (k === 'task' ? 'day' : k === 'instr' ? 'team' : 'home');

const half = (n: number) => Math.round(n * 2) / 2;

/** Turn review items into the short, human findings shown on the Review page. Titles come from the household's own names; numbers from the simulation. */
export function buildFindings(items: ReviewItem[], ctx: { t: T; house: House; routes: Partial<Record<RouteId, RouteResult>>; tasks: CareTask[]; instructionTitle?: (id: string) => string }): FindingView[] {
  const { t, house, routes, tasks } = ctx;
  const lang = usePrefs.getState().lang, N = (x: string) => trName(x, lang);
  const out: FindingView[] = [];
  for (const item of items) {
    const kind = kindOf(item), route = item.routeIds[0], res = route ? routes[route] : undefined;
    const ob: Obstruction | undefined = res?.obstructions.find((o) => (item.openingId ? o.openingId === item.openingId : item.objectIds.length ? o.kind === 'furniture-gap' && [...o.furnitureIds].sort().join() === [...item.objectIds].sort().join() : o.kind === (kind === 'step' ? 'step' : kind === 'turn' ? 'turning' : o.kind)));
    const routeLabel = N(house.routes.find((r) => r.id === route)?.label ?? item.title);
    const roomName = (() => { const r = house.rooms.find((x) => x.id === item.room)?.name; return r ? N(r) : r; })();
    let title = item.title, result = item.detail, cta = '', at: FindingView['at'] = ob?.at ?? null, widths: FindingView['widths'] = null;
    let go: FindingView['go'] = { href: '/rehearse', route };
    if (kind === 'doorway') {
      title = N(house.openings.find((o) => o.id === item.openingId)?.label ?? item.title);
      const cm = ob ? half(ob.requiredCm - ob.clearCm) : 0;
      result = t('v4.hm.f.doorway', { cm }); cta = t('v4.hm.f.doorway.cta');
      if (ob) widths = { open: ob.clearCm, chair: ob.requiredCm };
    } else if (kind === 'gap') {
      const names = item.objectIds.map((id) => house.furniture.find((x) => x.id === id)?.label).map((l) => (l ? N(l).toLowerCase() : l)).filter(Boolean) as string[];
      title = roomName ?? item.title; result = names.length >= 2 ? t('v4.hm.f.gap2', { a: names[0], b: names[1] }) : t('v4.hm.f.gap'); cta = t('v4.hm.f.gap.cta');
      go = { href: '/plan', route, room: item.room, object: item.objectIds[0] };
      if (ob) widths = { open: ob.clearCm, chair: ob.requiredCm };
    } else if (kind === 'step') {
      title = t('v4.hm.f.step.title'); result = t('v4.hm.f.step', { cm: ob ? half(ob.shortfallCm || ob.requiredCm - ob.clearCm) : 0 }); cta = t('v4.hm.f.step.cta');
    } else if (kind === 'turn') {
      title = `${t('v4.hm.f.turn.title')} · ${routeLabel}`; result = t('v4.hm.f.turn'); cta = t('v4.hm.f.turn.cta');
      at = at ?? (res ? { x: res.to.x, y: res.to.y } : null); go = { href: '/home', room: item.room };
    } else if (kind === 'spot') {
      title = routeLabel; result = t('v4.hm.f.spot'); cta = t('v4.hm.f.spot.cta');
    } else if (kind === 'missing') {
      title = routeLabel; result = t('v4.hm.f.missing'); cta = t('v4.hm.f.check'); at = res ? { x: res.to.x, y: res.to.y } : null; go = { href: '/profile' };
    } else if (kind === 'noroute') {
      title = routeLabel; result = t('v4.hm.f.noroute'); cta = t('v4.hm.f.check'); at = res ? { x: res.to.x, y: res.to.y } : null;
    } else if (kind === 'whatif') {
      const op = house.openings.find((o) => o.id === item.openingId), w = op ? house.walls.find((x) => x.id === op.wallId) : undefined;
      title = t('v4.hm.f.whatif.title', { name: N(op?.label ?? item.title).replace(/^Hypothetical change: /, '') }); result = t('v4.hm.f.whatif'); cta = t('v4.hm.f.whatif.cta'); go = { href: '/home' };
      if (op && w) { const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1; at = { x: w.a.x + ((w.b.x - w.a.x) / len) * op.at, y: w.a.y + ((w.b.y - w.a.y) / len) * op.at }; }
    } else if (kind === 'task') {
      const task = tasks.find((x) => x.id === item.taskId), c = item.id.split(':')[2];
      title = task ? t('v4.hm.f.activity', { time: fmtTime(task.start), title: N(task.title) }) : item.title;
      result = t(`v4.hm.f.${c}`); cta = c === 'transport' ? t('v4.hm.f.ride.cta') : c === 'journey' ? t('v4.hm.f.check') : t('v4.hm.acts.cta');
      const room = task ? house.rooms.find((r) => r.id === task.place) : undefined;
      at = room ? { x: room.x + room.w / 2, y: room.y + room.h / 2 } : null;
      go = c === 'journey' ? { href: '/rehearse', route: task?.linkedRoute as RouteId | undefined } : { href: '/day', minute: task?.start };
    } else {
      title = ctx.instructionTitle?.(item.instructionId ?? '') ?? item.title; result = t('v4.hm.f.instr'); cta = t('v4.hm.f.instr.cta'); at = null; go = { href: '/instructions' };
    }
    out.push({ item, group: groupOf(kind), kind, title, result, cta, at, widths, go });
  }
  // two findings at one spot would hide each other on the plan: nudge the later one aside
  const placed: { x: number; y: number }[] = [];
  for (const f of out) {
    if (!f.at) continue;
    const base = f.at; let p = base, k = 0;
    while (placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 45) && k < 6) { k++; p = { x: base.x + 48 * k, y: base.y + 20 * k }; }
    f.at = p; placed.push(p);
  }
  return out;
}
