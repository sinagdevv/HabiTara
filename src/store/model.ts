import type { Assumptions, Layout, RoomId, RouteId, Structural, House } from '@/domain/types';
import { baselineLayout, compileCached, defaultAssumptions, defaultStructural } from '@/domain/house';
import { DEMO_PLANS, type DemoKey } from '@/domain/demos';
import type { PlanSpec } from '@/domain/plan';
import { defaultEquipment, type Equipment } from '@/domain/equipment';
import { type CareTask, type Caregiver } from '@/domain/care-seed';
import { demoCare } from '@/domain/demo-care';
import type { ScheduleState } from '@/domain/schedule';
import type { Role } from '@/domain/permissions';
import { emptyAlaga, type AlagaState } from '@/domain/alaga';
import { demoAlaga } from '@/domain/alaga-seed';

// A household is everything that belongs to one family's scenario. Switching households never shares or leaks anything between them.
// `plan` is the single authoritative geometry; the compiled `House` is derived from it (see domain/plan.ts).
export type HouseholdId = string;
export type ViewMode = '3d' | '2d';
export const SCHEMA = 2;

export interface Snapshot { layout: Layout; structural: Structural; plan: PlanSpec }
export interface ReviewNote { id: string; itemId: string; author: string; role: Role; text: string; at: number }
export interface Clarification { id: string; itemId: string; text: string; by: string; at: number; answered: boolean }
export interface FamilyQuestion { id: string; text: string; by: string; at: number }
export interface Response { text: string; at: number }

export type Condition = 'stroke' | 'fracture' | 'post-surgical' | 'long-term' | 'other' | 'unspecified';
export type Movement = 'independent' | 'assisted' | 'wheelchair' | 'walker' | 'crutches' | 'other' | 'unsure';
export type AssistArea = 'rooms' | 'bed' | 'bathroom' | 'meals' | 'transport' | 'scheduled' | 'other' | 'unknown';
export type StairsPlan = 'permitted' | 'assist' | 'restricted' | 'unknown';

/** Kalagayan: documented circumstances. The condition is context only: nothing is derived from it. */
export interface Profile {
  preferredName: string; age: number | null;
  homecoming: string;                 // ISO date (YYYY-MM-DD), '' when not set
  homecomingMinute: number;           // minutes after midnight the first 24 hours begin
  condition: Condition; conditionNote: string;
  circumstances: string; professionalInstructions: string; familyNotes: string;
  movement: Movement; assistWith: AssistArea[]; assistOther: string;
  restrictions: string; stairs: StairsPlan;
  equipment: Equipment;
  /** Open questions the family wants the care team to answer (kept with the profile). */
  teamQuestions: { id: string; text: string; at: number }[];
}

export type Budget = '0' | '500' | '2000' | '5000' | 'custom' | 'unspecified';
export type Residence = 'owned' | 'rented' | 'shared' | 'other';
export type StructuralRule = 'permitted' | 'not-permitted' | 'permission-required' | 'unknown';
export type CostKind = 'purchase' | 'labor' | 'transport' | 'other';
/** Ayos: what the household has to work with. Costs are the family's own estimates; null means unknown, never zero. */
export interface Planning {
  budget: Budget; budgetCustom: number | null;
  residence: Residence; structural: StructuralRule;
  resources: string[]; resourcesNote: string;
  costs: { id: string; label: string; kind: CostKind; amount: number | null; note: string }[];
}

export interface Proposal {
  id: string; title: string; createdAt: number;
  layout: Layout;                              // proposed positions (only the moved items differ from the original)
  moved: string[]; source: 'search' | 'manual';
  basis: string;                               // signature of the layout/equipment/plan the proposal was evaluated against
  note: string;
}

export type ConcernState = 'draft' | 'shared' | 'under-review' | 'response' | 'acknowledged' | 'closed';
export interface ConcernEvent { id: string; at: number; by: string; role: Role; kind: 'state' | 'note' | 'question' | 'response'; text: string; state?: ConcernState }
export interface Concern {
  id: string; title: string; detail: string; itemId: string | null; createdAt: number; by: string;
  state: ConcernState; basis: string;           // basis = signature of the geometry/equipment when raised; compared with the current one to flag older findings
  events: ConcernEvent[];
}

export type RequestStatus = 'requested' | 'declined' | 'cancelled';
export interface Meta { id: HouseholdId; name: string; kind: 'demo' | 'custom' | 'quick'; demoKey?: DemoKey; createdAt: number; updatedAt: number; setup: 'complete' | { step: number } }

export interface Household {
  v: typeof SCHEMA;
  meta: Meta;
  profile: Profile; planning: Planning;
  plan: PlanSpec;
  layout: Layout; structural: Structural; assumptions: Assumptions;
  past: Snapshot[]; future: Snapshot[];
  selectedRoom: RoomId | null; selectedObject: string | null; routeId: RouteId; viewMode: ViewMode;
  minute: number;
  caregivers: Caregiver[]; tasks: CareTask[];
  assignments: Record<string, string | null>; transportArranged: boolean;
  requests: Record<string, { caregiverId: string; status: RequestStatus; at: number }>;
  responses: Record<string, Response>;
  notes: ReviewNote[]; reviewed: Record<string, { by: string; role: Role; at: number }>; flagged: Record<string, number>;
  clarifications: Clarification[]; questions: FamilyQuestion[];
  concerns: Concern[]; proposals: Proposal[]; activeProposal: string | null;
  sharedAt: number | null;
  rehearsed: Partial<Record<RouteId, number>>;
  /** Alaga: real daily-care reminders and what people reported. Real clock only; the simulated day never writes here. */
  alaga: AlagaState;
}

export const houseOf = (h: Household): House => compileCached(h.plan);

export const scheduleStateOf = (h: Household): ScheduleState => ({
  assignments: h.assignments, transportArranged: h.transportArranged && !h.assumptions.transportUnavailable,
  unavailableAllDay: h.assumptions.andreaUnavailable ? [h.caregivers[0]?.id ?? ''] : [],
});

export const emptyProfile = (): Profile => ({
  preferredName: '', age: null, homecoming: '', homecomingMinute: 9 * 60, condition: 'unspecified', conditionNote: '',
  circumstances: '', professionalInstructions: '', familyNotes: '', movement: 'unsure', assistWith: [], assistOther: '', restrictions: '', stairs: 'unknown',
  equipment: defaultEquipment(), teamQuestions: [],
});
export const emptyPlanning = (): Planning => ({ budget: 'unspecified', budgetCustom: null, residence: 'owned', structural: 'unknown', resources: [], resourcesNote: '', costs: [] });

export const budgetAmount = (p: Planning): number | null =>
  p.budget === 'unspecified' ? null : p.budget === 'custom' ? (p.budgetCustom != null && p.budgetCustom >= 0 ? p.budgetCustom : null) : Number(p.budget);

let seq = 0;
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A blank household around a plan. Used by custom setup, templates and quick routes. */
export function blank(meta: Pick<Meta, 'id' | 'name' | 'kind'> & Partial<Meta>, plan: PlanSpec): Household {
  const house = compileCached(plan);
  const now = Date.now();
  return {
    v: SCHEMA, meta: { createdAt: now, updatedAt: now, setup: 'complete', ...meta },
    profile: emptyProfile(), planning: emptyPlanning(), plan,
    layout: baselineLayout(house), structural: defaultStructural(), assumptions: defaultAssumptions(),
    past: [], future: [], selectedRoom: null, selectedObject: null, routeId: plan.routes[0]?.id ?? '', viewMode: '3d', minute: 7 * 60,
    caregivers: [], tasks: [], assignments: {}, requests: {}, transportArranged: true, responses: {}, notes: [], reviewed: {}, flagged: {}, clarifications: [], questions: [],
    concerns: [], proposals: [], activeProposal: null, sharedAt: null, rehearsed: {}, alaga: emptyAlaga(),
  };
}

/** The three fictional demonstration households. Deterministic: calling this always returns the same starting state. */
export function freshDemo(key: DemoKey): Household {
  const plan = DEMO_PLANS[key](), care = demoCare(key);
  const h = blank({ id: key, name: care.name, kind: 'demo', demoKey: key }, plan);
  return { ...h, ...care.state, meta: { ...h.meta, name: care.name }, profile: care.profile, planning: care.planning, routeId: care.routeId, alaga: demoAlaga(key) };
}

export const DEMO_IDS: DemoKey[] = ['reyes', 'santos', 'delacruz'];
