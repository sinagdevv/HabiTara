'use client';
import { create } from 'zustand';
import type { Assumptions, Layout, Placement, RoomId, RouteId } from '@/domain/types';
import { baselineLayout, defaultAssumptions, defaultStructural, furnitureById, setActiveHouse } from '@/domain/house';
import { checkPlacement, type PlacementCheck } from '@/domain/obstacles';
import { assign as assignTo, eligibleCaregivers } from '@/domain/schedule';
import { DEMO_PLANS, type DemoKey } from '@/domain/demos';
import * as P from '@/domain/plan';
import type { PlanEdit, PlanSpec } from '@/domain/plan';
import { PERSONAS, can, type Action, type Persona, type Role } from '@/domain/permissions';
import type { CareTask, Caregiver } from '@/domain/care-seed';
import { scenarioOf } from '@/domain/scenario';
import {
  DEMO_IDS, SCHEMA, blank, freshDemo, houseOf, newId, scheduleStateOf,
  type Concern, type ConcernEvent, type ConcernState, type Household, type HouseholdId, type Planning, type Profile, type Proposal, type ViewMode,
} from './model';
import type { Equipment } from '@/domain/equipment';
import { read, write, remove, key, ownKeys } from './storage';
import { migrateV2, sanitize } from './migrate';
import { emit } from './events';
import { audio } from '@/audio/AudioManager';

interface Toast { id: number; text: string; tone: 'info' | 'warn' }
const TUTORIAL = 'tutorial';

interface AppState {
  hydrated: boolean;
  role: Role; persona: Persona;
  active: HouseholdId; returnTo: HouseholdId;
  households: Record<HouseholdId, Household>;
  order: HouseholdId[];                                  // ids in display order (demos first, then custom)
  entered: boolean;                                      // the first-launch choice has been made
  recovered: string[];                                   // households that could not be read and were set aside
  toast: Toast | null;
  hydrate: () => void;
  setRole: (r: Role, p?: Persona) => void;
  setPersona: (p: Persona) => void;
  enter: () => void;
  // households
  selectHousehold: (id: HouseholdId) => void;
  createHousehold: (h: Household, o?: { select?: boolean }) => void;
  duplicateHousehold: (id: HouseholdId) => HouseholdId | null;
  deleteHousehold: (id: HouseholdId) => void;
  renameHousehold: (id: HouseholdId, name: string) => void;
  resetDemo: (id: HouseholdId) => void;
  resetAllDemos: () => void;
  setSetup: (id: HouseholdId, setup: Household['meta']['setup']) => void;
  startTutorial: (key?: DemoKey) => void; endTutorial: () => void; resetTutorial: () => void;
  // generic
  patch: (fn: (h: Household) => Household) => void;
  selectRoom: (r: RoomId | null) => void; selectObject: (id: string | null) => void;
  setRoute: (r: RouteId) => void; setView: (v: ViewMode) => void; setMinute: (m: number) => void; markRehearsed: (r: RouteId) => void;
  // Kalagayan
  updateProfile: (p: Partial<Profile>) => void; setEquipment: (p: Partial<Equipment>) => void;
  addTeamQuestion: (text: string) => void; removeTeamQuestion: (id: string) => void;
  // Ayos
  updatePlanning: (p: Partial<Planning>) => void;
  addCost: (c: Planning['costs'][number]) => void; updateCost: (id: string, p: Partial<Planning['costs'][number]>) => void; removeCost: (id: string) => void;
  addProposal: (p: Proposal) => void; removeProposal: (id: string) => void; previewProposal: (id: string | null) => void; applyProposal: (id: string) => void;
  // Tahanan
  moveObject: (id: string, p: Placement, o?: { coalesce?: boolean }) => PlacementCheck;
  nudge: (id: string, dx: number, dy: number) => PlacementCheck;
  rotate: (id: string) => PlacementCheck;
  editPlan: (fn: (plan: PlanSpec) => PlanEdit, o?: { label?: string }) => PlanEdit;
  setOpeningWidth: (openingId: string, width: number | null) => void; setStepHeight: (h: number | null) => void;
  undo: () => void; redo: () => void; restoreLayout: () => void; restoreScenario: () => void; restoreOriginal: () => void;
  setAssumption: (p: Partial<Assumptions>) => void;
  // Araw and Katuwang
  assign: (taskId: string, caregiverId: string | null) => { ok: boolean; reason?: string };
  requestHelp: (taskId: string, caregiverId: string) => { ok: boolean; reason?: string };
  reply: (taskId: string, accept: boolean) => void;
  cancelRequest: (taskId: string) => void;
  setTransport: (v: boolean) => void;
  addCaregiver: (c: Caregiver) => void; updateCaregiver: (id: string, p: Partial<Caregiver>) => void; removeCaregiver: (id: string) => void;
  addTask: (t: CareTask) => void; updateTask: (id: string, p: Partial<CareTask>) => void; removeTask: (id: string) => void;
  respond: (instructionId: string, text: string) => void;
  addNote: (itemId: string, text: string) => void; toggleReviewed: (itemId: string) => void; toggleFlag: (itemId: string) => void;
  addClarification: (itemId: string, text: string) => void; addQuestion: (text: string) => void; markShared: () => void;
  addConcern: (c: { title: string; detail: string; itemId?: string | null }) => string;
  setConcernState: (id: string, state: ConcernState, text?: string) => void;
  addConcernEvent: (id: string, kind: ConcernEvent['kind'], text: string) => void;
  resetPart: (part: 'layout' | 'journeys' | 'caregivers' | 'review' | 'timeline') => void;
  say: (text: string, tone?: 'info' | 'warn') => void;
}

let tutorialKey: DemoKey = 'reyes';
const practiceCopy = (key: DemoKey): Household => { const f = freshDemo(key); return { ...f, meta: { ...f.meta, id: TUTORIAL, name: 'Tutorial practice data' } }; };
const SNAP_LIMIT = 60;
let lastMove = { id: '', t: 0 };
let toastId = 1;
const DEMO_NAMES: Record<string, string> = {};

const withActive = (get: () => AppState) => get().households[get().active];

/** Items that moved with their rooms keep their relationship to the plan: shift layout entries by the same delta as the home. */
function reconcileLayout(layout: Layout, before: PlanSpec, after: PlanSpec): Layout {
  const out: Layout = {};
  for (const f of after.furniture) {
    const old = before.furniture.find((x) => x.id === f.id), cur = layout[f.id];
    if (!old || !cur) { out[f.id] = { ...f.home }; continue; }
    out[f.id] = { x: cur.x + (f.home.x - old.home.x), y: cur.y + (f.home.y - old.home.y), rot: cur.rot };
  }
  return out;
}

export const useApp = create<AppState>((set, get) => {
  const cur = () => withActive(get);
  const update = (fn: (h: Household) => Household) => set((s) => {
    const before = s.households[s.active]; if (!before) return s;
    const next = fn(before);
    return next === before ? s : { households: { ...s.households, [s.active]: { ...next, meta: { ...next.meta, updatedAt: Date.now() } } } };
  });
  const guard = (a: Action) => {
    if (can(get().role, a)) return true;
    get().say('This workspace is read-only for that. Switch roles to make the change.', 'warn');
    return false;
  };
  const pushSnap = (h: Household, coalesce: boolean) => {
    const snap = { layout: h.layout, structural: h.structural, plan: h.plan };
    const past = coalesce ? h.past : [...h.past, snap].slice(-SNAP_LIMIT);
    return { past, future: [] as typeof h.future };
  };
  const demoOrCustom = (id: string) => (DEMO_IDS as string[]).includes(id);

  return {
    hydrated: false, role: 'family', persona: 'Andrea', active: 'reyes', returnTo: 'reyes',
    households: Object.fromEntries(DEMO_IDS.map((k) => [k, freshDemo(k)])), order: [...DEMO_IDS], entered: false, recovered: [],
    toast: null,

    hydrate: () => {
      const r = read<{ role: Role; persona: Persona }>('role', { role: 'family', persona: 'Andrea' });
      const index = read<{ ids: string[]; active: string; entered: boolean } | null>('index', null);
      const households: Record<string, Household> = Object.fromEntries(DEMO_IDS.map((k) => [k, freshDemo(k)]));
      const recovered: string[] = [];
      let ids: string[] = [...DEMO_IDS];
      // earlier version (V2) state is migrated, never deleted
      const mig = migrateV2();
      for (const m of mig) { households[m.meta.id] = m; if (!ids.includes(m.meta.id)) ids.push(m.meta.id); }
      const stored = new Set(ownKeys().filter((k) => k.startsWith(key('hh:'))).map((k) => k.slice(key('hh:').length)));
      for (const id of [...(index?.ids ?? []), ...stored]) {
        if (id === TUTORIAL) continue;
        const raw = read<unknown>(`hh:${id}`, null);
        if (raw == null) continue;
        const h = sanitize(raw, id);
        if (!h) { recovered.push(id); write(`corrupt:${id}`, raw); continue; }
        households[id] = h; if (!ids.includes(id)) ids.push(id);
      }
      ids = ids.filter((i) => households[i]);
      const active = index && households[index.active] ? index.active : 'reyes';
      setActiveHouse(houseOf(households[active]));
      set((s) => ({ hydrated: true, role: r.role, persona: r.persona, active, returnTo: active, households: { ...s.households, ...households }, order: ids, entered: !!index?.entered || mig.length > 0, recovered }));
    },
    setRole: (role, persona) => {
      const p = persona ?? PERSONAS[role][role === 'clinician' ? 1 : 0];
      set({ role, persona: p });
      write('role', { role, persona: p });
      emit('role-changed', role);
    },
    setPersona: (persona) => { set({ persona }); write('role', { role: get().role, persona }); },
    enter: () => { set({ entered: true }); persistIndex(); },

    selectHousehold: (id) => {
      const h = get().households[id]; if (!h) return;
      setActiveHouse(houseOf(h));
      set({ active: id, returnTo: id, role: 'family', persona: firstFamily(h) });
      persistIndex();
    },
    createHousehold: (h, o) => {
      set((s) => ({ households: { ...s.households, [h.meta.id]: h }, order: s.order.includes(h.meta.id) ? s.order : [...s.order, h.meta.id] }));
      if (o?.select !== false) get().selectHousehold(h.meta.id); else persistIndex();
    },
    duplicateHousehold: (id) => {
      const src = get().households[id]; if (!src) return null;
      const nid = newId('h-'), now = Date.now();
      const copy: Household = structuredClone({ ...src, meta: { ...src.meta, id: nid, name: `${src.meta.name} (copy)`, kind: src.meta.kind === 'demo' ? 'custom' : src.meta.kind, demoKey: undefined, createdAt: now, updatedAt: now }, past: [], future: [], proposals: src.proposals, selectedObject: null });
      get().createHousehold(copy, { select: false });
      return nid;
    },
    deleteHousehold: (id) => {
      if (demoOrCustom(id) || id === TUTORIAL) return;                    // demonstration households are reset, never deleted
      const wasActive = get().active === id;
      remove(`hh:${id}`);
      set((s) => { const households = { ...s.households }; delete households[id]; return { households, order: s.order.filter((x) => x !== id) }; });
      if (wasActive) get().selectHousehold('reyes'); else persistIndex();
    },
    renameHousehold: (id, name) => set((s) => (s.households[id] && name.trim() ? { households: { ...s.households, [id]: { ...s.households[id], meta: { ...s.households[id].meta, name: name.trim().slice(0, 60), updatedAt: Date.now() } } } } : s)),
    resetDemo: (id) => {
      if (!demoOrCustom(id)) return;
      const f = freshDemo(id as 'reyes');
      set((s) => ({ households: { ...s.households, [id]: f } }));
      remove(`hh:${id}`);
      // let this demo's reminders alert again after a reset; alerts of real households are left alone
      const al = read<{ day: string; ids: string[] }>('alaga-alerted', { day: '', ids: [] }); write('alaga-alerted', { ...al, ids: al.ids.filter((x) => !x.startsWith(`demo-${id}-`)) });
      if (get().active === id) setActiveHouse(houseOf(f));
      audio.sfx('reset');
    },
    resetAllDemos: () => { DEMO_IDS.forEach((id) => get().resetDemo(id)); },
    setSetup: (id, setup) => set((s) => (s.households[id] ? { households: { ...s.households, [id]: { ...s.households[id], meta: { ...s.households[id].meta, setup } } } } : s)),

    // Guided demonstrations run on their own copy of a demonstration household, so practice never touches the saved one.
    startTutorial: (key = 'reyes') => {
      const t = practiceCopy(key); tutorialKey = key;
      setActiveHouse(houseOf(t));
      set((s) => ({ returnTo: s.active === TUTORIAL ? s.returnTo : s.active, active: TUTORIAL, households: { ...s.households, [TUTORIAL]: t }, role: 'family', persona: 'Andrea' }));
    },
    endTutorial: () => { const id = get().returnTo; const h = get().households[id]; if (h) setActiveHouse(houseOf(h)); set({ active: id }); },
    resetTutorial: () => set((s) => { const t = practiceCopy(tutorialKey); if (s.active === TUTORIAL) setActiveHouse(houseOf(t)); return { households: { ...s.households, [TUTORIAL]: t } }; }),

    patch: (fn) => update(fn),
    selectRoom: (selectedRoom) => {
      update((h) => ({ ...h, selectedRoom, selectedObject: selectedRoom ? h.selectedObject : null }));
      if (selectedRoom) { emit('room-selected', selectedRoom); audio.sfx('wood'); }
    },
    selectObject: (selectedObject) => {
      update((h) => ({ ...h, selectedObject, selectedRoom: selectedObject ? furnitureById(selectedObject, houseOf(h))?.room ?? h.selectedRoom : h.selectedRoom }));
      if (selectedObject) { emit('object-selected', selectedObject); audio.sfx('tick'); }
    },
    setRoute: (routeId) => { update((h) => ({ ...h, routeId })); emit('route-chosen', routeId); },
    setView: (viewMode) => { update((h) => ({ ...h, viewMode })); emit('view-changed', viewMode); audio.sfx('fold'); },
    setMinute: (minute) => {
      update((h) => ({ ...h, minute: Math.max(0, Math.min(24 * 60 - 1, Math.round(minute))) }));
      emit('timeline-moved', minute);
    },
    markRehearsed: (r) => { update((h) => ({ ...h, rehearsed: { ...h.rehearsed, [r]: Date.now() } })); emit('route-run', r); },

    // ---- Kalagayan
    updateProfile: (p) => update((h) => ({ ...h, profile: { ...h.profile, ...p } })),
    setEquipment: (p) => update((h) => ({ ...h, profile: { ...h.profile, equipment: { ...h.profile.equipment, ...p } } })),
    addTeamQuestion: (text) => { if (text.trim()) update((h) => ({ ...h, profile: { ...h.profile, teamQuestions: [...h.profile.teamQuestions, { id: newId('tq'), text: text.trim(), at: Date.now() }] } })); },
    removeTeamQuestion: (id) => update((h) => ({ ...h, profile: { ...h.profile, teamQuestions: h.profile.teamQuestions.filter((q) => q.id !== id) } })),

    // ---- Ayos
    updatePlanning: (p) => update((h) => ({ ...h, planning: { ...h.planning, ...p } })),
    addCost: (c) => update((h) => ({ ...h, planning: { ...h.planning, costs: [...h.planning.costs, c] } })),
    updateCost: (id, p) => update((h) => ({ ...h, planning: { ...h.planning, costs: h.planning.costs.map((c) => (c.id === id ? { ...c, ...p } : c)) } })),
    removeCost: (id) => update((h) => ({ ...h, planning: { ...h.planning, costs: h.planning.costs.filter((c) => c.id !== id) } })),
    addProposal: (p) => { emit('proposal-added', p.id); update((h) => ({ ...h, proposals: [...h.proposals.filter((x) => x.id !== p.id), p].slice(-12), activeProposal: p.id })); },
    removeProposal: (id) => update((h) => ({ ...h, proposals: h.proposals.filter((p) => p.id !== id), activeProposal: h.activeProposal === id ? null : h.activeProposal })),
    previewProposal: (id) => update((h) => ({ ...h, activeProposal: id })),
    // Only an explicit user action changes the real layout. A proposal on its own never moves anything.
    applyProposal: (id) => {
      if (!guard('move-furniture')) return;
      update((h) => { const p = h.proposals.find((x) => x.id === id); return p ? { ...h, ...pushSnap(h, false), layout: { ...h.layout, ...p.layout }, activeProposal: null } : h; });
      emit('object-moved', id); emit('proposal-applied', id); audio.sfx('settle');
    },

    // ---- Tahanan
    moveObject: (id, p, o) => {
      if (!guard('move-furniture')) return { ok: false, reason: 'Read-only for this role' };
      const h = cur();
      const res = checkPlacement(id, p, h.layout, scenarioOf(h), houseOf(h));
      if (!res.ok) { audio.sfx('reject'); return res; }
      const prev = h.layout[id];
      if (prev && prev.x === p.x && prev.y === p.y && prev.rot === p.rot) return res;
      const coalesce = !!o?.coalesce && lastMove.id === id && Date.now() - lastMove.t < 900 && h.past.length > 0;
      lastMove = { id, t: Date.now() };
      update((hh) => ({ ...hh, ...pushSnap(hh, coalesce), layout: { ...hh.layout, [id]: { x: p.x, y: p.y, rot: p.rot } } }));
      emit('object-moved', id);
      audio.sfx('settle');
      return res;
    },
    nudge: (id, dx, dy) => { const p = cur().layout[id]; return get().moveObject(id, { ...p, x: p.x + dx, y: p.y + dy }, { coalesce: true }); },
    rotate: (id) => { const p = cur().layout[id]; return get().moveObject(id, { ...p, rot: (p.rot + 90) % 360 }); },

    // A structural edit of the recorded plan. On failure the previous valid plan is kept and the reason is shown.
    editPlan: (fn) => {
      if (!guard('propose-structural')) return { ok: false, reason: 'Read-only for this role' };
      const h = cur(); const res = fn(h.plan);
      if (!res.ok) { get().say(res.reason, 'warn'); audio.sfx('reject'); return res; }
      const house = houseOf({ ...h, plan: res.plan });
      const layout = reconcileLayout(h.layout, h.plan, res.plan);
      // furniture that has been moved away from home must still be valid in the new plan; otherwise keep the edit and reset only that item
      for (const f of res.plan.furniture) { const c = checkPlacement(f.id, layout[f.id], layout, scenarioOf({ ...h, plan: res.plan, layout }), house); if (!c.ok && f.movable) layout[f.id] = { ...f.home }; }
      const routeId = res.plan.routes.some((r) => r.id === h.routeId) ? h.routeId : res.plan.routes[0]?.id ?? '';
      setActiveHouse(house);
      update((hh) => ({ ...hh, ...pushSnap(hh, false), plan: res.plan, layout, routeId, activeProposal: null }));
      emit('object-moved', 'plan'); audio.sfx('settle');
      return res;
    },
    setOpeningWidth: (openingId, width) => {
      if (!guard('propose-structural')) return;
      update((h) => {
        const ow = { ...h.structural.openingWidth };
        if (width == null) delete ow[openingId]; else ow[openingId] = width;
        return { ...h, ...pushSnap(h, false), structural: { ...h.structural, openingWidth: ow } };
      });
      emit('object-moved', openingId);
    },
    setStepHeight: (stepHeight) => {
      if (!guard('propose-structural')) return;
      update((h) => ({ ...h, ...pushSnap(h, false), structural: { ...h.structural, stepHeight } }));
    },

    undo: () => {
      update((h) => {
        const s = h.past[h.past.length - 1];
        if (!s) return h;
        setActiveHouse(houseOf({ ...h, plan: s.plan }));
        return { ...h, past: h.past.slice(0, -1), future: [...h.future, { layout: h.layout, structural: h.structural, plan: h.plan }], layout: s.layout, structural: s.structural, plan: s.plan };
      });
      emit('undo'); audio.sfx('undo');
    },
    redo: () => { audio.sfx('redo'); update((h) => {
      const s = h.future[h.future.length - 1];
      if (!s) return h;
      setActiveHouse(houseOf({ ...h, plan: s.plan }));
      return { ...h, future: h.future.slice(0, -1), past: [...h.past, { layout: h.layout, structural: h.structural, plan: h.plan }], layout: s.layout, structural: s.structural, plan: s.plan };
    }); },
    restoreLayout: () => update((h) => ({ ...h, ...pushSnap(h, false), layout: baselineLayout(houseOf(h)), structural: defaultStructural(), selectedObject: null, activeProposal: null })),
    // Back to the first recorded state of this home: the demonstration plan, or the earliest snapshot of a custom one.
    restoreOriginal: () => update((h) => {
      const plan = h.meta.demoKey ? DEMO_PLANS[h.meta.demoKey]() : h.past[0]?.plan ?? h.plan;
      setActiveHouse(houseOf({ ...h, plan }));
      return { ...h, ...pushSnap(h, false), plan, layout: baselineLayout(houseOf({ ...h, plan })), structural: defaultStructural(), selectedObject: null, activeProposal: null, routeId: plan.routes.some((r) => r.id === h.routeId) ? h.routeId : plan.routes[0]?.id ?? '' };
    }),
    restoreScenario: () => update((h) => ({ ...h, assumptions: defaultAssumptions() })),
    setAssumption: (p) => { if (guard('change-assumptions')) update((h) => ({ ...h, assumptions: { ...h.assumptions, ...p } })); },

    // ---- Araw and Katuwang. A request is only a request: it becomes an assignment when the person answers yes.
    assign: (taskId, caregiverId) => {
      if (!guard('assign-caregiver')) return { ok: false, reason: 'Read-only for this role' };
      const h = cur(), task = h.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, reason: 'Unknown activity' };
      const r = assignTo(task, caregiverId, h.tasks, h.caregivers, scheduleStateOf(h));
      if (!r.ok) { get().say(r.reason, 'warn'); return r; }
      update((hh) => { const rq = { ...hh.requests }; delete rq[taskId]; return { ...hh, assignments: r.state.assignments, requests: rq }; });
      emit('assigned', { taskId, caregiverId }); audio.sfx('confirm');
      return { ok: true };
    },
    requestHelp: (taskId, caregiverId) => {
      if (!guard('assign-caregiver')) return { ok: false, reason: 'Read-only for this role' };
      const h = cur(), task = h.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, reason: 'Unknown activity' };
      if (!eligibleCaregivers(task, h.tasks, h.caregivers, scheduleStateOf(h)).some((c) => c.id === caregiverId)) { const reason = 'That person is not marked available and suitable for this activity.'; get().say(reason, 'warn'); return { ok: false, reason }; }
      update((hh) => ({ ...hh, requests: { ...hh.requests, [taskId]: { caregiverId, status: 'requested', at: Date.now() } } }));
      emit('requested', { taskId, caregiverId }); audio.sfx('tick');
      return { ok: true };
    },
    reply: (taskId, accept) => {
      const h = cur(), rq = h.requests[taskId];
      if (!rq || rq.status !== 'requested') return;
      if (accept) { get().assign(taskId, rq.caregiverId); }
      else { update((hh) => ({ ...hh, requests: { ...hh.requests, [taskId]: { ...rq, status: 'declined' } } })); audio.sfx('reject'); }
    },
    cancelRequest: (taskId) => update((h) => {
      const rq = h.requests[taskId]; if (!rq) return h;
      return { ...h, requests: { ...h.requests, [taskId]: { ...rq, status: 'cancelled' } } };
    }),
    setTransport: (v) => { if (guard('assign-caregiver')) update((h) => ({ ...h, transportArranged: v })); },
    addCaregiver: (c) => update((h) => ({ ...h, caregivers: [...h.caregivers, c] })),
    updateCaregiver: (id, p) => update((h) => ({ ...h, caregivers: h.caregivers.map((c) => (c.id === id ? { ...c, ...p } : c)) })),
    removeCaregiver: (id) => update((h) => ({
      ...h, caregivers: h.caregivers.filter((c) => c.id !== id),
      assignments: Object.fromEntries(Object.entries(h.assignments).map(([k, v]) => [k, v === id ? null : v])),
      requests: Object.fromEntries(Object.entries(h.requests).filter(([, r]) => r.caregiverId !== id)),
    })),
    addTask: (t) => update((h) => ({ ...h, tasks: [...h.tasks, t].sort((a, b) => a.start - b.start), assignments: { ...h.assignments, [t.id]: null } })),
    updateTask: (id, p) => update((h) => ({ ...h, tasks: h.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)).sort((a, b) => a.start - b.start) })),
    removeTask: (id) => update((h) => {
      const assignments = { ...h.assignments }; delete assignments[id]; const requests = { ...h.requests }; delete requests[id];
      return { ...h, tasks: h.tasks.filter((t) => t.id !== id), assignments, requests };
    }),

    respond: (instructionId, text) => {
      if (guard('respond-instruction')) update((h) => ({ ...h, responses: { ...h.responses, [instructionId]: { text, at: Date.now() } } }));
    },
    addNote: (itemId, text) => {
      if (!guard('add-note') || !text.trim()) return;
      const { persona, role } = get();
      update((h) => ({ ...h, notes: [...h.notes, { id: newId('n'), itemId, author: persona, role, text: text.trim(), at: Date.now() }] }));
    },
    toggleReviewed: (itemId) => {
      if (!guard('mark-reviewed')) return;
      const { persona, role } = get();
      update((h) => {
        const r = { ...h.reviewed };
        if (r[itemId]) delete r[itemId]; else r[itemId] = { by: persona, role, at: Date.now() };
        return { ...h, reviewed: r };
      });
    },
    toggleFlag: (itemId) => {
      if (!guard('flag-item')) return;
      update((h) => { const f = { ...h.flagged }; if (f[itemId]) delete f[itemId]; else f[itemId] = Date.now(); return { ...h, flagged: f }; });
      audio.sfx('pencil');
    },
    addClarification: (itemId, text) => {
      if (!guard('request-clarification') || !text.trim()) return;
      update((h) => ({ ...h, clarifications: [...h.clarifications, { id: newId('c'), itemId, text: text.trim(), by: get().persona, at: Date.now(), answered: false }] }));
    },
    addQuestion: (text) => {
      if (guard('ask-question') && text.trim()) update((h) => ({ ...h, questions: [...h.questions, { id: newId('q'), text: text.trim(), by: get().persona, at: Date.now() }] }));
    },
    markShared: () => { update((h) => ({ ...h, sharedAt: Date.now() })); emit('shared'); },

    addConcern: ({ title, detail, itemId }) => {
      const id = newId('k'), { persona, role } = get();
      update((h) => {
        const c: Concern = { id, title: title.trim(), detail: detail.trim(), itemId: itemId ?? null, createdAt: Date.now(), by: persona, state: 'draft', basis: basisOf(h),
          events: [{ id: newId('e'), at: Date.now(), by: persona, role, kind: 'state', text: 'Draft created', state: 'draft' }] };
        return { ...h, concerns: [...h.concerns, c] };
      });
      return id;
    },
    setConcernState: (id, state, text) => {
      const { persona, role } = get();
      update((h) => ({ ...h, concerns: h.concerns.map((c) => (c.id === id ? { ...c, state, events: [...c.events, { id: newId('e'), at: Date.now(), by: persona, role, kind: 'state', text: text ?? '', state }] } : c)) }));
    },
    addConcernEvent: (id, kind, text) => {
      if (!text.trim()) return;
      const { persona, role } = get();
      update((h) => ({ ...h, concerns: h.concerns.map((c) => (c.id === id ? { ...c, events: [...c.events, { id: newId('e'), at: Date.now(), by: persona, role, kind, text: text.trim() }] } : c)) }));
    },

    // targeted demo resets: the active demonstration household only, deterministic, and never touching preferences or custom households
    resetPart: (part) => {
      const id = get().active; if (!demoOrCustom(id) && id !== TUTORIAL) return;
      const f = freshDemo((id === TUTORIAL ? tutorialKey : id) as DemoKey);
      set((s) => {
        const d = s.households[id];
        const next = part === 'layout' ? { ...d, plan: f.plan, layout: f.layout, structural: f.structural, assumptions: f.assumptions, past: [], future: [], selectedObject: null, selectedRoom: null, proposals: [], activeProposal: null, profile: { ...d.profile, equipment: f.profile.equipment } }
          : part === 'journeys' ? { ...d, rehearsed: {}, routeId: f.routeId }
          : part === 'caregivers' ? { ...d, caregivers: f.caregivers, tasks: f.tasks, assignments: f.assignments, requests: f.requests, transportArranged: true }
          : part === 'review' ? { ...d, notes: [], reviewed: {}, flagged: {}, clarifications: [], questions: [], concerns: [], sharedAt: null, responses: {} }
          : { ...d, minute: f.minute };
        if (part === 'layout') setActiveHouse(houseOf(next));
        return { households: { ...s.households, [id]: next } };
      });
      audio.sfx('reset');
    },
    say: (text, tone = 'info') => {
      const id = toastId++;
      set({ toast: { id, text, tone } });
      setTimeout(() => { if (get().toast?.id === id) set({ toast: null }); }, 4200);
    },
  };
});

const firstFamily = (h: Household): Persona => (h.caregivers[0]?.name.split(' ')[0] ?? 'Family');
/** A short signature of what findings depend on. Concerns carry it so older findings can be told apart from current ones. */
export const basisOf = (h: Household): string => `${planSig(h.plan)}|${JSON.stringify(h.layout)}|${JSON.stringify(h.structural)}|${JSON.stringify(h.profile.equipment)}`;
const sigCache = new WeakMap<PlanSpec, string>();
export function planSig(p: PlanSpec): string { let s = sigCache.get(p); if (!s) { s = JSON.stringify([p.rooms, p.openings, p.furniture, p.open]); sigCache.set(p, s); } return s; }

export const useHousehold = <T,>(sel: (h: Household) => T): T => useApp((s) => sel(s.households[s.active] ?? s.households.reyes));
export { SCHEMA, blank, DEMO_NAMES, P };

// ---- persistence + cross-tab sync (every household persists except the tutorial practice data) ----
function persistIndex() {
  const s = useApp.getState();
  write('index', { ids: s.order, active: s.active === TUTORIAL ? s.returnTo : s.active, entered: s.entered });
}
if (typeof window !== 'undefined') {
  const timers: Record<string, ReturnType<typeof setTimeout>> = {};
  const dirty = new Set<string>();
  let applying = false;
  let prev = useApp.getState().households;
  const flush = () => { for (const d of dirty) { clearTimeout(timers[d]); const h = useApp.getState().households[d]; if (h) write('hh:' + d, h); } dirty.clear(); persistIndex(); };
  useApp.subscribe((s) => {
    if (!s.hydrated || applying) { prev = s.households; return; }
    for (const id of Object.keys(s.households)) {
      if (id === TUTORIAL || s.households[id] === prev[id]) continue;
      dirty.add(id); clearTimeout(timers[id]);
      timers[id] = setTimeout(flush, 200);
    }
    // the live geometry always follows the active household
    const a = s.households[s.active]; if (a) setActiveHouse(houseOf(a));
    prev = s.households;
  });
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('beforeunload', flush);
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.newValue) return;
    applying = true;
    try {
      const v = JSON.parse(e.newValue);
      if (e.key === key('role')) useApp.setState({ role: v.role, persona: v.persona });
      else if (e.key.startsWith(key('hh:'))) { const id = e.key.slice(key('hh:').length); const h = sanitize(v, id); if (h) useApp.setState((s) => ({ households: { ...s.households, [id]: h } })); }
    } catch { /* ignore malformed */ }
    applying = false;
  });
}
