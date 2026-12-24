import type { FurnitureKind, RouteDef } from './types';
import { delaCruzPlan, reyesPlan, santosPlan } from './demos';
import { validate, type OpeningSpec, type PlanSpec, type RoomSpec } from './plan';

// Starting points for a household's home. Templates are plain PlanSpecs with neutral names: every dimension, door and piece of
// furniture can be edited afterwards. They are examples, not surveys of a real building.
export type TemplateKind = 'compact' | 'bungalow' | 'multigenerational';
export const TEMPLATES: { id: TemplateKind; name: string; blurb: string; area: string }[] = [
  { id: 'compact', name: 'Compact rental', blurb: 'One sleeping area, a shared living and dining space, a small kitchen and a bathroom.', area: 'about 21 m²' },
  { id: 'bungalow', name: 'Single-story bungalow', blurb: 'A hallway connects the living areas, two bedrooms and the bathroom.', area: 'about 55 m²' },
  { id: 'multigenerational', name: 'Multigenerational household', blurb: 'Several bedrooms open onto a shared living, dining and kitchen space.', area: 'about 55 m²' },
];

const NEUTRAL_ROOM: Record<string, string> = { "Tatay's bedroom": 'Bedroom', "Andrea's room": 'Second bedroom', "Tatay Ramon's room": 'Bedroom', "Parents' room": 'Second bedroom', "Children's room": 'Third bedroom' };
const NEUTRAL_OPENING: Record<string, string> = { "Andrea's door": 'Second bedroom door', "Andrea's window": 'Second bedroom window', "Tatay Ramon's door": 'Bedroom door', "Parents' door": 'Second bedroom door', "Children's door": 'Third bedroom door' };
const bed = (l: string) => (/'s bed$/.test(l) && !/Parents|Child/.test(l) ? 'Bed' : l);

/** Neutral labels for a demonstration plan, and no scenario-only items. */
function neutral(p: PlanSpec, names: { bed: string; second?: string }): PlanSpec {
  const first = p.furniture.find((f) => f.kind === 'bed')?.id;
  return {
    ...p, scenarioOnly: {},
    rooms: p.rooms.map((r) => ({ ...r, name: NEUTRAL_ROOM[r.name] ?? r.name })),
    openings: p.openings.map((o) => ({ ...o, label: NEUTRAL_OPENING[o.label] ?? o.label })),
    furniture: p.furniture.filter((f) => f.id !== 'basket').map((f) => (f.id === first ? { ...f, label: names.bed } : { ...f, label: f.id === 'bed-andrea' ? (names.second ?? 'Second bed') : bed(f.label).replace('(what-if)', '').trim() })),
    anchors: p.anchors.map((a) => (/bed/i.test(a.label) ? { ...a, label: names.bed } : /Tatay|Elena|Ramon/.test(a.label) ? { ...a, label: a.label.replace(/Tatay Ramon's |Tatay's |Elena's /, '') } : a)),
    routes: p.routes.map((r) => ({ ...r, blurb: r.blurb.replace(/Tatay’s |Tatay |Elena’s /g, '').replace(/the sofa/, 'the sofa') })),
  };
}

export function templatePlan(kind: TemplateKind): PlanSpec {
  const p = kind === 'compact' ? santosPlan() : kind === 'bungalow' ? reyesPlan() : delaCruzPlan();
  const n = neutral(p, { bed: 'Bed' });
  return { ...n, routes: n.routes.map((r) => ({ ...r, blurb: r.blurb || r.label })) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Quick route setup: a partial household built from one journey. Nothing outside the journey is invented, and the two end rooms
// are marked illustrative: their sizes were not recorded, so turning space inside them is never evaluated.
export type QuickJourney = 'bedroom-bathroom' | 'entrance-bedroom' | 'bedroom-dining' | 'custom';
export const QUICK_JOURNEYS: { id: QuickJourney; label: string; from: string; to: string }[] = [
  { id: 'bedroom-bathroom', label: 'Bedroom to bathroom', from: 'Bedroom', to: 'Bathroom' },
  { id: 'entrance-bedroom', label: 'Entrance to bedroom', from: 'Entrance', to: 'Bedroom' },
  { id: 'bedroom-dining', label: 'Bedroom to dining area', from: 'Bedroom', to: 'Dining area' },
  { id: 'custom', label: 'Another journey', from: 'Start', to: 'Destination' },
];
export interface QuickFurniture { label: string; w: number; d: number; where: 'start' | 'passage' | 'end'; movable: boolean }
export interface QuickRouteInput {
  journey: QuickJourney; startName: string; endName: string;
  passageLength: number | null; passageWidth: number | null; startDoorWidth: number | null; endDoorWidth: number | null;
  turn: boolean; furniture: QuickFurniture[];
}
export const ILLUSTRATIVE = 300;           // cm: the placeholder side of the two end rooms (never presented as a measurement)

export type QuickResult = { ok: true; plan: PlanSpec } | { ok: false; reason: string; missing: ('passageLength' | 'passageWidth' | 'startDoorWidth' | 'endDoorWidth')[] };

export function quickRoutePlan(q: QuickRouteInput): QuickResult {
  const missing = (['passageLength', 'passageWidth', 'startDoorWidth', 'endDoorWidth'] as const).filter((k) => !(q[k] != null && (q[k] as number) > 0));
  if (missing.length) return { ok: false, reason: 'We need these measurements before building this journey. Nothing is assumed for a measurement left blank.', missing: [...missing] };
  const L = q.passageLength!, P = q.passageWidth!, S = q.startDoorWidth!, E = q.endDoorWidth!;
  if (P < 40 || L < 60) return { ok: false, reason: 'The passage must be at least 40 cm wide and 60 cm long to be modeled.', missing: [] };
  if (S > P - 10 || E > P - 10) return { ok: false, reason: `A doorway cannot be wider than the passage it opens onto (${P} cm). Check the doorway and passage widths.`, missing: [] };
  const A = ILLUSTRATIVE, mid = A / 2;
  const start: RoomSpec = { id: 'start', name: q.startName.trim() || 'Start', x0: 0, y0: 0, x1: A, y1: A, floor: 'wood', illustrative: true };
  const pass: RoomSpec = { id: 'passage', name: 'Passage', x0: A, y0: mid - P / 2, x1: A + L, y1: mid + P / 2, floor: 'cement' };
  const end: RoomSpec = q.turn
    ? { id: 'end', name: q.endName.trim() || 'Destination', x0: A + L - A, y0: mid + P / 2, x1: A + L, y1: mid + P / 2 + A, floor: 'tile', illustrative: true }
    : { id: 'end', name: q.endName.trim() || 'Destination', x0: A + L, y0: 0, x1: A + L + A, y1: A, floor: 'tile', illustrative: true };
  const door = (id: string, label: string, a: string, b: string, at: number, width: number): OpeningSpec => ({ id, kind: 'door', label, a, b, at, width, height: 210, sill: 0, swing: { hinge: 'a', into: 1 } });
  const endAt = q.turn ? A + L - Math.min(mid, L / 2) : mid;
  const openings = [door('start-door', `${start.name} doorway`, 'start', 'passage', mid, S), door('end-door', `${end.name} doorway`, 'passage', 'end', endAt, E)];
  const furniture = q.furniture.filter((f) => f.w > 0 && f.d > 0).map((f, i) => {
    const kind: FurnitureKind = 'console';
    if (f.where === 'passage') return { id: `item-${i}`, kind, label: f.label || 'Furniture', w: f.w, d: f.d, h: 80, movable: f.movable, collide: true, room: 'passage', home: { x: A + L / 2, y: mid - P / 2 + 8 + f.d / 2, rot: 0 } };
    const r = f.where === 'start' ? start : end;
    return { id: `item-${i}`, kind, label: f.label || 'Furniture', w: f.w, d: f.d, h: 80, movable: f.movable, collide: true, room: r.id, home: { x: r.x0 + 12 + f.w / 2 + 40, y: r.y0 + 12 + f.d / 2 + 5, rot: 0 } };
  });
  const startA = { id: 'start', label: start.name, kind: 'room' as const, roomId: 'start', fx: 0.5, fy: 0.5, h: 0 };
  const endA = { id: 'end', label: end.name, kind: 'room' as const, roomId: 'end', fx: 0.5, fy: 0.5, h: q.turn ? Math.PI / 2 : 0 };
  const label = QUICK_JOURNEYS.find((j) => j.id === q.journey)?.label ?? `${start.name} to ${end.name}`;
  const routes: RouteDef[] = [{ id: 'journey', label: q.journey === 'custom' ? `${start.name} to ${end.name}` : label, from: 'start', to: 'end', blurb: 'The one journey recorded in this partial model' }];
  const plan: PlanSpec = { rooms: [start, pass, end], open: [], openings, furniture, entrance: null, anchors: [startA, endA], routes, partial: true };
  const v = validate(plan);
  return v.ok ? { ok: true, plan } : { ok: false, reason: v.reason, missing: [] };
}
