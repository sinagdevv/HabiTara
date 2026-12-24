import { validate } from '@/domain/plan';
import { defaultEquipment } from '@/domain/equipment';
import { blank, freshDemo, SCHEMA, type Household } from './model';
import { read, write } from './storage';
import { demoAlaga } from '@/domain/alaga-seed';

// Earlier versions kept the Reyes demonstration in `ds:demo` and an empty-plan sandbox in `ds:sandbox` (schema v1).
// Migration copies them into the household model. The old keys are left in place: migration never destroys user data.
interface V1 {
  v: 1; layout?: Household['layout']; structural?: Household['structural']; assumptions?: Household['assumptions'];
  chair?: { width: number; length: number; margin: number; maxThreshold: number };
  selectedRoom?: string | null; selectedObject?: string | null; routeId?: string; viewMode?: '3d' | '2d'; minute?: number;
  caregivers?: Household['caregivers']; tasks?: Household['tasks']; assignments?: Household['assignments']; transportArranged?: boolean;
  requests?: Household['requests']; responses?: Household['responses']; notes?: Household['notes']; reviewed?: Household['reviewed']; flagged?: Household['flagged'];
  clarifications?: Household['clarifications']; questions?: Household['questions']; sharedAt?: number | null; rehearsed?: Household['rehearsed'];
}

function fromV1(old: V1, base: Household): Household {
  const equipment = old.chair
    ? defaultEquipment({ type: 'wheelchair', width: old.chair.width, length: old.chair.length, margin: old.chair.margin, maxThreshold: old.chair.maxThreshold, status: 'recorded', source: 'Earlier version of HabiTara' })
    : base.profile.equipment;
  return {
    ...base,
    layout: { ...base.layout, ...(old.layout ?? {}) }, structural: old.structural ?? base.structural, assumptions: { ...base.assumptions, ...(old.assumptions ?? {}) },
    selectedRoom: old.selectedRoom ?? null, selectedObject: old.selectedObject ?? null, routeId: old.routeId ?? base.routeId, viewMode: old.viewMode ?? '3d', minute: old.minute ?? base.minute,
    caregivers: old.caregivers ?? base.caregivers, tasks: old.tasks ?? base.tasks, assignments: old.assignments ?? base.assignments, transportArranged: old.transportArranged ?? true,
    requests: old.requests ?? {}, responses: old.responses ?? {}, notes: old.notes ?? [], reviewed: old.reviewed ?? {}, flagged: old.flagged ?? {},
    clarifications: old.clarifications ?? [], questions: old.questions ?? [], sharedAt: old.sharedAt ?? null, rehearsed: old.rehearsed ?? {},
    profile: { ...base.profile, equipment },
  };
}

export function migrateV2(): Household[] {
  if (read<boolean>('migrated:v2', false)) return [];
  const out: Household[] = [];
  const demo = read<V1 | null>('ds:demo', null), sandbox = read<V1 | null>('ds:sandbox', null);
  try {
    if (demo && demo.v === 1) out.push(fromV1(demo, freshDemo('reyes')));
    if (sandbox && sandbox.v === 1) {
      const base = freshDemo('reyes');
      const b = blank({ id: 'reyes-sandbox', name: 'Reyes house: sandbox (from an earlier version)', kind: 'custom' }, base.plan);
      out.push(fromV1(sandbox, { ...b, profile: base.profile, planning: base.planning, caregivers: [], tasks: [], assignments: {} }));
    }
  } catch { return []; }
  out.forEach((h) => write(`hh:${h.meta.id}`, h));
  write('migrated:v2', true);
  return out;
}

/** Accept a stored household only if it is the current schema and its geometry is valid. Missing fields are filled from defaults. */
export function sanitize(raw: unknown, id: string): Household | null {
  try {
    const r = raw as Partial<Household> | null;
    if (!r || r.v !== SCHEMA || !r.meta || !r.plan || !Array.isArray(r.plan.rooms) || !r.plan.rooms.length) return null;
    if (!Array.isArray(r.plan.openings) || !Array.isArray(r.plan.furniture) || !Array.isArray(r.plan.routes) || !Array.isArray(r.plan.anchors)) return null;
    if (!validate(r.plan).ok) return null;
    const b = blank({ id, name: r.meta.name || 'Household', kind: r.meta.kind ?? 'custom' }, r.plan);
    const arr = <T,>(v: unknown, d: T[]): T[] => (Array.isArray(v) ? (v as T[]) : d);
    return {
      ...b, ...r, v: SCHEMA, meta: { ...b.meta, ...r.meta, id },
      profile: { ...b.profile, ...r.profile, equipment: { ...b.profile.equipment, ...r.profile?.equipment }, assistWith: arr(r.profile?.assistWith, []), teamQuestions: arr(r.profile?.teamQuestions, []) },
      planning: { ...b.planning, ...r.planning, resources: arr(r.planning?.resources, []), costs: arr(r.planning?.costs, []) },
      assumptions: { ...b.assumptions, ...r.assumptions }, structural: { ...b.structural, ...r.structural, openingWidth: { ...(r.structural?.openingWidth ?? {}) } },
      layout: { ...b.layout, ...(r.layout ?? {}) },
      past: arr(r.past, []), future: arr(r.future, []), caregivers: arr(r.caregivers, []), tasks: arr(r.tasks, []), notes: arr(r.notes, []), clarifications: arr(r.clarifications, []),
      alaga: r.alaga && Array.isArray(r.alaga.reminders) ? { reminders: r.alaga.reminders, records: r.alaga.records ?? {} } : r.meta.kind === 'demo' ? demoAlaga(r.meta.demoKey ?? id) : b.alaga,
      questions: arr(r.questions, []), concerns: arr(r.concerns, []), proposals: arr(r.proposals, []),
      assignments: { ...(r.assignments ?? {}) }, requests: { ...(r.requests ?? {}) }, responses: { ...(r.responses ?? {}) }, reviewed: { ...(r.reviewed ?? {}) }, flagged: { ...(r.flagged ?? {}) }, rehearsed: { ...(r.rehearsed ?? {}) },
      routeId: r.plan.routes.some((x) => x.id === r.routeId) ? (r.routeId as string) : r.plan.routes[0]?.id ?? '',
    };
  } catch { return null; }
}
