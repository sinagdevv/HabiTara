import type { House, RouteId, RouteResult } from './types';
import type { Household } from '@/store/model';
import { budgetAmount } from '@/store/model';
import { EQUIPMENT_LABEL, STATUS_LABEL, equipmentState, MISSING_MESSAGE } from './equipment';
import { fmtRange } from './care-seed';

// The printable preparation summary, assembled from the household only. Pure: same inputs, same output. It lists what the model
// measured and what is open. It never scores, approves or recommends.
export interface HomegoingInput { h: Household; house: House; routes: Partial<Record<RouteId, RouteResult>>; baseline: Partial<Record<RouteId, RouteResult>>; now?: Date }

export interface Homegoing {
  generated: string; patient: string; household: string;
  equipment: { type: string; dims: string; status: string; source: string; notes: string };
  measurements: { label: string; value: string; hypothetical: boolean }[];
  routes: { id: string; label: string; result: string; original: string; details: string[] }[];
  moved: { label: string; from: string; to: string }[];
  proposals: { title: string; moved: string[]; note: string }[];
  costs: { budget: number | null; purchases: number; known: number; remaining: number | null; over: boolean; unknown: string[]; items: { label: string; kind: string; amount: number | null }[]; purchaseNote: string };
  unconfirmed: string[];
  assignments: { time: string; title: string; who: string; status: 'confirmed' | 'unassigned' | 'none-needed' }[];
  pending: { title: string; who: string; status: string }[];
  questions: string[];
  notes: { by: string; at: number; text: string; about: string }[];
  limitations: string[];
}

const cm = (n: number) => `${Math.round(n * 10) / 10} cm`;
const pos = (p: { x: number; y: number; rot: number }) => `(${Math.round(p.x)}, ${Math.round(p.y)}) cm, ${p.rot}°`;

export function assembleHomegoing({ h, house, routes, baseline, now = new Date() }: HomegoingInput): Homegoing {
  const eq = h.profile.equipment, st = equipmentState(eq, h.assumptions);
  const dims = `${eq.width != null ? cm(eq.width) + ' wide' : 'width unknown'}, ${eq.length != null ? cm(eq.length) + ' long' : 'length unknown'}`;
  const measurements: Homegoing['measurements'] = house.openings.filter((o) => o.kind === 'door' || o.kind === 'arch').map((o) => {
    const w = h.structural.openingWidth[o.id];
    return { label: o.label, value: cm(w ?? o.width), hypothetical: w != null };
  });
  if (house.step) measurements.push({ label: house.step.label, value: cm(h.structural.stepHeight ?? house.step.height), hypothetical: h.structural.stepHeight != null });
  if (h.assumptions.wheelchairWidth != null) measurements.push({ label: 'Wheelchair width (what-if)', value: cm(h.assumptions.wheelchairWidth), hypothetical: true });

  const routeRows = house.routes.map((r) => {
    const cur = routes[r.id], base = baseline[r.id];
    return { id: r.id, label: r.label, result: cur?.label ?? 'Not calculated', original: base?.label ?? 'Not calculated', details: [...(cur?.obstructions.map((o) => o.message) ?? []), ...(cur && !cur.obstructions.length && cur.status !== 'available' ? cur.notes : [])] };
  });

  const moved = house.furniture.flatMap((f) => { const p = h.layout[f.id]; return p && (p.x !== f.home.x || p.y !== f.home.y || p.rot !== f.home.rot) ? [{ label: f.label, from: pos(f.home), to: pos(p) }] : []; });
  const proposals = h.proposals.map((p) => ({ title: p.title, moved: p.moved.map((id) => house.furniture.find((f) => f.id === id)?.label ?? id), note: p.note }));

  // ponytail: local sums; the Ayos budget module may replace this if it exports the same figures
  const budget = budgetAmount(h.planning), known = h.planning.costs.reduce((s, c) => s + (c.amount ?? 0), 0);
  const purchases = h.planning.costs.filter((c) => c.kind === 'purchase').reduce((s, c) => s + (c.amount ?? 0), 0);
  const remaining = budget == null ? null : budget - known;
  const costs: Homegoing['costs'] = {
    budget, purchases, known, remaining, over: remaining != null && remaining < 0, unknown: h.planning.costs.filter((c) => c.amount == null).map((c) => c.label),
    items: h.planning.costs.map((c) => ({ label: c.label, kind: c.kind, amount: c.amount })),
    purchaseNote: h.planning.costs.some((c) => c.kind === 'purchase') ? '' : 'No additional purchases recorded.',
  };

  const unconfirmed: string[] = [];
  if (st.kind === 'unsupported') unconfirmed.push(`Equipment: ${EQUIPMENT_LABEL[st.type]} has no movement model, so no journey was checked.`);
  if (st.kind === 'missing') unconfirmed.push(`${MISSING_MESSAGE} (Equipment ${st.missing.join(' and ')} not recorded.)`);
  if (st.kind === 'ok' && eq.status !== 'recorded') unconfirmed.push(`Equipment dimensions are ${STATUS_LABEL[eq.status].toLowerCase()}, not recorded.`);
  if (st.kind === 'ok') for (const r of house.routes) { const x = routes[r.id]; if (x?.status === 'measurement') unconfirmed.push(`${r.label}: ${x.notes.find((n) => /measure/i.test(n)) ?? 'a nearby space needs a measurement.'}`); }
  if (house.partial) unconfirmed.push('Partial model: the sizes of the start and destination rooms were not recorded.');
  if (h.profile.stairs === 'unknown') unconfirmed.push('Whether stairs are part of the documented plan.');
  if (!h.profile.homecoming) unconfirmed.push('Expected homecoming date.');

  const who = (id: string | null | undefined) => h.caregivers.find((c) => c.id === id)?.name ?? '';
  const assignments = h.tasks.map((t) => ({
    time: fmtRange(t.start % 1440, (t.start + t.duration) % 1440), title: t.title, who: who(h.assignments[t.id]),
    status: (t.assist === 'none' && !t.transport ? 'none-needed' : h.assignments[t.id] ? 'confirmed' : 'unassigned') as Homegoing['assignments'][number]['status'],
  }));
  const pending = Object.entries(h.requests).filter(([, r]) => r.status === 'requested').map(([id, r]) => ({ title: h.tasks.find((t) => t.id === id)?.title ?? id, who: who(r.caregiverId), status: 'Requested, not confirmed' }));

  return {
    generated: now.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }),
    patient: h.profile.preferredName || 'Name not recorded', household: h.meta.name,
    equipment: { type: EQUIPMENT_LABEL[eq.type], dims, status: STATUS_LABEL[eq.status], source: eq.source, notes: eq.notes },
    measurements, routes: routeRows, moved, proposals, costs, unconfirmed, assignments, pending,
    questions: [...h.profile.teamQuestions.map((q) => q.text), ...h.questions.map((q) => q.text)],
    notes: h.notes.map((n) => ({ by: n.author, at: n.at, text: n.text, about: n.itemId })),
    limitations: [
      'A geometric model of rectangles on a floor plan. It says nothing about a person’s ability, safety or medical needs.',
      'Measurements are the family’s own inputs. Real homes may differ; check every dimension on site.',
      'Movement checks cover wheelchair footprints only, on a grid with a few centimetres of resolution.',
      'Professional review in this prototype is a simulation. Nothing here is a clinical approval.',
    ],
  };
}
