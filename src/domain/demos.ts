import type { AnchorDef, FurnitureDef, FurnitureKind, RouteDef } from './types';
import type { OpeningSpec, PlanSpec, RoomSpec } from './plan';

// Fictional demonstration geometry. Every value is an input for a prototype, not a survey of a real building.
// Local axes of furniture: width runs along local x, the "front" faces local +y. rot 0 = front faces south.
const f = (id: string, kind: FurnitureKind, label: string, w: number, d: number, h: number, room: string, x: number, y: number, rot = 0, movable = true, collide = true): FurnitureDef =>
  ({ id, kind, label, w, d, h, room, movable, collide, home: { x, y, rot } });
const room = (id: string, name: string, x0: number, y0: number, x1: number, y1: number, floor: RoomSpec['floor']): RoomSpec => ({ id, name, x0, y0, x1, y1, floor });
const door = (id: string, label: string, a: string, b: string, at: number, width: number, swing?: OpeningSpec['swing'], side?: OpeningSpec['side']): OpeningSpec => ({ id, kind: 'door', label, a, b, at, width, height: 210, sill: 0, swing, side });
const arch = (id: string, label: string, a: string, b: string, at: number, width: number): OpeningSpec => ({ id, kind: 'arch', label, a, b, at, width, height: 230, sill: 0 });
const win = (id: string, label: string, a: string, side: 'n' | 's' | 'e' | 'w', at: number, width: number, height = 120, sill = 90): OpeningSpec => ({ id, kind: 'window', label, a, b: 'outside', side, at, width, height, sill });
const roomAnchor = (id: string, label: string, roomId: string, fx: number, fy: number, h: number): AnchorDef => ({ id, label, kind: 'room', roomId, fx, fy, h });
const route = (id: string, label: string, from: string, to: string, blurb: string): RouteDef => ({ id, label, from, to, blurb });

// ---------------------------------------------------------------------------------------------------------------------
// A. Reyes: a single-storey bungalow, 8.8 m x 7.6 m over wall centre-lines. Block walls: 15 cm exterior, 10 cm interior.
export function reyesPlan(): PlanSpec {
  const R = { x: 405, y: 445, w: 170, h: 307.5 };      // bathroom interior, used to place its anchor
  return {
    rooms: [
      room('living', 'Living room', 0, 0, 400, 300, 'wood'), room('dining', 'Dining area', 400, 0, 640, 300, 'wood'), room('kitchen', 'Kitchen', 640, 0, 880, 300, 'tile'),
      room('hall', 'Hallway', 0, 300, 880, 440, 'cement'), room('bedroom', "Tatay's bedroom", 0, 440, 400, 760, 'wood'),
      room('bathroom', 'Bathroom', 400, 440, 580, 760, 'tile'), room('andrea', "Andrea's room", 580, 440, 880, 760, 'wood'),
    ],
    open: [['living', 'dining']],
    openings: [
      door('front-door', 'Front door', 'living', 'outside', 150, 90, { hinge: 'a', into: -1 }, 'w'),
      arch('hall-arch', 'Hall opening', 'living', 'hall', 120, 120),
      door('bedroom-door', 'Bedroom door', 'hall', 'bedroom', 330, 80, { hinge: 'b', into: 1 }),
      door('bathroom-door', 'Bathroom door', 'hall', 'bathroom', 490, 60, { hinge: 'a', into: 1 }),
      door('andrea-door', "Andrea's door", 'hall', 'andrea', 730, 80, { hinge: 'a', into: 1 }),
      arch('kitchen-arch', 'Kitchen opening', 'dining', 'kitchen', 150, 100),
      win('win-living', 'Living window', 'living', 'n', 160, 120), win('win-dining', 'Dining window', 'dining', 'n', 520, 140), win('win-kitchen', 'Kitchen window', 'kitchen', 'n', 760, 100, 100, 110),
      win('win-bedroom', 'Bedroom window', 'bedroom', 's', 200, 120), win('win-bath', 'Bathroom window', 'bathroom', 's', 490, 50, 60, 140), win('win-andrea', "Andrea's window", 'andrea', 's', 730, 120),
    ],
    furniture: [
      f('sofa', 'sofa', 'Sofa', 200, 90, 85, 'living', 300, 52.5, 0), f('tv-unit', 'tv-unit', 'TV cabinet', 120, 40, 52, 'living', 245, 275, 180),
      f('rug-living', 'rug', 'Woven rug', 220, 150, 1, 'living', 215, 185, 0, false, false), f('plant-living', 'plant', 'Potted plant', 40, 40, 110, 'living', 30, 270, 0),
      f('fan', 'fan', 'Electric fan', 40, 40, 120, 'living', 30, 40, 0), f('slippers', 'slippers', 'Slippers', 28, 14, 6, 'living', 24, 225, 0),
      f('dining-set', 'dining-set', 'Dining table and chairs', 160, 100, 76, 'dining', 425, 209.5, 0), f('plant-dining', 'plant', 'Potted plant', 36, 36, 90, 'dining', 610, 275, 0),
      f('counter', 'counter', 'Kitchen counter', 227.5, 60, 90, 'kitchen', 758.75, 37.5, 0, false), f('fridge', 'fridge', 'Refrigerator', 70, 70, 175, 'kitchen', 837.5, 260, 180, false),
      f('console', 'console', 'Console table', 80, 28, 78, 'hall', 800, 320, 0), f('plant-hall', 'plant', 'Potted plant', 30, 30, 80, 'hall', 855, 420, 0),
      f('basket', 'basket', 'Laundry basket (what-if)', 50, 40, 45, 'hall', 260, 370, 0),
      f('bed', 'bed', "Tatay's bed", 150, 190, 55, 'bedroom', 102.5, 600, 270), f('bedside', 'bedside', 'Bedside table', 40, 40, 55, 'bedroom', 27.5, 695, 270),
      f('wardrobe', 'wardrobe', 'Wardrobe', 120, 55, 190, 'bedroom', 80, 472.5, 0),
      f('toilet', 'toilet', 'Toilet', 40, 70, 70, 'bathroom', 450, 717.5, 180, false), f('sink', 'sink', 'Sink', 50, 40, 85, 'bathroom', 425, 520, 270, false),
      f('shower', 'shower', 'Shower area', 90, 90, 200, 'bathroom', 530, 707.5, 0, false),
      f('bed-andrea', 'bed', "Andrea's bed", 90, 190, 50, 'andrea', 772.5, 705, 90), f('desk', 'desk', 'Desk', 120, 60, 75, 'andrea', 615, 560, 90),
    ],
    entrance: { openingId: 'front-door', stepHeight: 15, stepDepth: 45 },
    anchors: [
      { id: 'landing', label: 'Front step', kind: 'opening', openingId: 'front-door', dist: 110 },
      { id: 'door-inside', label: 'Inside the front door', kind: 'opening', openingId: 'front-door', dist: -75 },
      roomAnchor('living', 'Living room', 'living', (250 - 7.5) / 392.5, (190 - 7.5) / 287.5, 0),
      { id: 'bedroom', label: "Tatay's bed", kind: 'furniture', furnitureId: 'bed', lx: 0, ly: 170, lh: -Math.PI / 2, alt: { when: 'bedroomRelocated', furnitureId: 'bed-andrea', lx: -120, ly: 0, lh: 0 } },
      roomAnchor('bathroom', 'Bathroom', 'bathroom', (510 - R.x) / R.w, (540 - R.y) / R.h, Math.PI / 2),
      { id: 'dining', label: 'Dining table', kind: 'furniture', furnitureId: 'dining-set', lx: 50, ly: -116, lh: Math.PI / 2 },
    ],
    routes: [
      route('entrance-bedroom', 'Entrance to bedroom', 'landing', 'bedroom', 'From the front step to Tatay’s bed'),
      route('bedroom-bathroom', 'Bedroom to bathroom', 'bedroom', 'bathroom', 'Through the hallway to the bathroom door'),
      route('bedroom-dining', 'Bedroom to dining area', 'bedroom', 'dining', 'Past the sofa to the dining table'),
      route('living-entrance', 'Living room to entrance', 'living', 'door-inside', 'From the sofa area to the front door'),
      route('bathroom-bedroom', 'Bathroom to bedroom', 'bathroom', 'bedroom', 'The way back from the bathroom'),
    ],
    scenarioOnly: { basket: 'hallwayObstructed' },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// B. Santos: a compact rental unit, about 22 m2 inside. Sleeping area on the west, a shared living and dining space, a galley
// kitchen and a small bathroom. The dining table is movable and, where it stands, blocks the way out of the sleeping area.
export function santosPlan(): PlanSpec {
  return {
    rooms: [
      room('sleeping', 'Sleeping area', 0, 0, 240, 300, 'wood'), room('living', 'Living and dining', 240, 0, 560, 300, 'wood'),
      room('bathroom', 'Bathroom', 0, 300, 170, 420, 'tile'), room('kitchen', 'Kitchen', 170, 300, 560, 420, 'tile'),
    ],
    open: [],
    openings: [
      door('front-door', 'Front door', 'living', 'outside', 215, 85, { hinge: 'a', into: -1 }, 'e'),
      door('sleep-door', 'Sleeping area door', 'sleeping', 'living', 130, 78, { hinge: 'a', into: 1 }),
      door('bathroom-door', 'Bathroom door', 'sleeping', 'bathroom', 85, 70, { hinge: 'a', into: 1 }),
      arch('kitchen-arch', 'Kitchen opening', 'living', 'kitchen', 400, 100),
      win('win-sleeping', 'Sleeping area window', 'sleeping', 'n', 120, 100), win('win-living', 'Living window', 'living', 'n', 400, 120),
      win('win-kitchen', 'Kitchen window', 'kitchen', 's', 450, 90, 100, 100), win('win-bath', 'Bathroom window', 'bathroom', 's', 85, 40, 60, 140),
    ],
    furniture: [
      f('bed', 'bed', "Elena's bed", 90, 190, 55, 'sleeping', 102.5, 52.5, 270), f('bedside', 'bedside', 'Bedside table', 35, 35, 55, 'sleeping', 216, 28, 0),
      f('cabinet', 'cabinet', 'Storage cabinet', 80, 45, 150, 'sleeping', 30, 190, 270), f('plant-sleeping', 'plant', 'Potted plant', 30, 30, 70, 'sleeping', 215, 275, 0),
      f('sofa', 'sofa', 'Sofa', 170, 75, 80, 'living', 465, 45, 0), f('tv-unit', 'tv-unit', 'TV cabinet', 90, 40, 52, 'living', 530, 130, 90),
      f('dining-set', 'dining-set', 'Dining table and chairs', 120, 80, 76, 'living', 335, 180, 0), f('rug-living', 'rug', 'Woven rug', 180, 120, 1, 'living', 390, 150, 0, false, false),
      f('plant-living', 'plant', 'Potted plant', 34, 34, 90, 'living', 262, 275, 0),
      f('counter', 'counter', 'Kitchen counter', 220, 55, 90, 'kitchen', 375, 385, 0, false), f('fridge', 'fridge', 'Refrigerator', 60, 60, 160, 'kitchen', 520, 380, 180, false),
      f('toilet', 'toilet', 'Toilet', 38, 65, 70, 'bathroom', 142, 375, 0, false), f('sink', 'sink', 'Sink', 45, 35, 85, 'bathroom', 27, 340, 270, false),
      f('shower', 'shower', 'Shower area', 50, 50, 200, 'bathroom', 32, 388, 0, false),
    ],
    entrance: { openingId: 'front-door', stepHeight: 2, stepDepth: 45 },
    anchors: [
      { id: 'landing', label: 'Outside the front door', kind: 'opening', openingId: 'front-door', dist: 110 },
      { id: 'door-inside', label: 'Inside the front door', kind: 'opening', openingId: 'front-door', dist: -75 },
      { id: 'bed', label: "Elena's bed", kind: 'furniture', furnitureId: 'bed', lx: -120, ly: 0, lh: 0 },
      roomAnchor('bathroom', 'Bathroom', 'bathroom', 0.524, 0.42, Math.PI / 2),
      { id: 'dining', label: 'Dining table', kind: 'furniture', furnitureId: 'dining-set', lx: 120, ly: 0, lh: Math.PI },
    ],
    routes: [
      route('bed-dining', 'Bed to dining table', 'bed', 'dining', 'Out of the sleeping area to the table'),
      route('bed-entrance', 'Bed to the front door', 'bed', 'door-inside', 'Across the living space to the door'),
      route('bed-bathroom', 'Bed to bathroom', 'bed', 'bathroom', 'Through the bathroom door'),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// C. Dela Cruz: a multigenerational home, about 55 m2 inside. No hallway: the bedrooms open onto the shared living and
// dining space and the kitchen. The recorded entrance has no step.
export function delaCruzPlan(): PlanSpec {
  return {
    rooms: [
      room('living', 'Living room', 0, 0, 400, 300, 'wood'), room('dining', 'Dining area', 400, 0, 680, 300, 'wood'), room('kitchen', 'Kitchen', 680, 0, 1000, 300, 'tile'),
      room('lolo', "Tatay Ramon's room", 0, 300, 280, 600, 'wood'), room('bathroom', 'Bathroom', 280, 300, 440, 600, 'tile'),
      room('parents', "Parents' room", 440, 300, 700, 600, 'wood'), room('kids', "Children's room", 700, 300, 1000, 600, 'wood'),
    ],
    open: [['living', 'dining']],
    openings: [
      door('front-door', 'Front door', 'living', 'outside', 150, 90, { hinge: 'a', into: -1 }, 'w'),
      door('lolo-door', "Tatay Ramon's door", 'lolo', 'living', 140, 80, { hinge: 'a', into: -1 }),
      door('bathroom-door', 'Bathroom door', 'bathroom', 'living', 345, 75, { hinge: 'a', into: -1 }),
      door('parents-door', "Parents' door", 'parents', 'dining', 520, 80, { hinge: 'a', into: -1 }),
      door('kids-door', "Children's door", 'kids', 'kitchen', 850, 80, { hinge: 'a', into: -1 }),
      arch('kitchen-arch', 'Kitchen opening', 'dining', 'kitchen', 150, 110),
      win('win-living', 'Living window', 'living', 'n', 200, 140), win('win-dining', 'Dining window', 'dining', 'n', 540, 120), win('win-kitchen', 'Kitchen window', 'kitchen', 'n', 840, 100, 100, 110),
      win('win-lolo', 'Window', 'lolo', 's', 140, 110), win('win-parents', 'Window', 'parents', 's', 570, 120), win('win-kids', 'Window', 'kids', 's', 850, 140),
    ],
    furniture: [
      f('sofa', 'sofa', 'Sofa', 190, 85, 85, 'living', 250, 52.5, 0), f('tv-unit', 'tv-unit', 'TV cabinet', 110, 40, 52, 'living', 80, 27.5, 0),
      f('rug-living', 'rug', 'Woven rug', 200, 140, 1, 'living', 220, 170, 0, false, false), f('fan', 'fan', 'Electric fan', 40, 40, 120, 'living', 30, 40, 0),
      f('dining-set', 'dining-set', 'Dining table and chairs', 180, 100, 76, 'dining', 540, 150, 0), f('plant-dining', 'plant', 'Potted plant', 36, 36, 90, 'dining', 650, 270, 0),
      f('counter', 'counter', 'Kitchen counter', 290, 60, 90, 'kitchen', 840, 37.5, 0, false), f('fridge', 'fridge', 'Refrigerator', 70, 70, 175, 'kitchen', 955, 200, 180, false),
      f('bed-lolo', 'bed', "Tatay Ramon's bed", 100, 190, 55, 'lolo', 110, 540, 90), f('bedside-lolo', 'bedside', 'Bedside table', 40, 40, 55, 'lolo', 30, 465, 0),
      f('wardrobe-lolo', 'wardrobe', 'Wardrobe', 110, 50, 190, 'lolo', 250, 450, 90),
      f('toilet', 'toilet', 'Toilet', 40, 70, 70, 'bathroom', 315, 553, 180, false), f('sink', 'sink', 'Sink', 50, 40, 85, 'bathroom', 305, 400, 270, false),
      f('shower', 'shower', 'Shower area', 90, 90, 200, 'bathroom', 390, 545, 0, false),
      f('bed-parents', 'bed', "Parents' bed", 150, 190, 55, 'parents', 545, 450, 0), f('wardrobe-parents', 'wardrobe', 'Wardrobe', 110, 55, 190, 'parents', 655, 450, 90),
      f('bunk-kids', 'bed', 'Bunk bed', 100, 190, 150, 'kids', 810, 360, 90), f('bed-kids', 'bed', "Child's bed", 90, 190, 50, 'kids', 895, 480, 90),
      f('basket', 'basket', 'Laundry basket', 50, 40, 45, 'kids', 960, 330, 0),
    ],
    entrance: { openingId: 'front-door', stepHeight: 0, stepDepth: 45 },
    anchors: [
      { id: 'landing', label: 'Outside the front door', kind: 'opening', openingId: 'front-door', dist: 110 },
      { id: 'door-inside', label: 'Inside the front door', kind: 'opening', openingId: 'front-door', dist: -75 },
      { id: 'bed', label: "Tatay Ramon's bed", kind: 'furniture', furnitureId: 'bed-lolo', lx: -125, ly: 0, lh: 0 },
      roomAnchor('bathroom', 'Bathroom', 'bathroom', 0.63, 0.3, Math.PI / 2),
      { id: 'dining', label: 'Dining table', kind: 'furniture', furnitureId: 'dining-set', lx: -155, ly: 0, lh: 0 },
      roomAnchor('living', 'Living room', 'living', 0.5, 0.55, 0),
    ],
    routes: [
      route('bed-bathroom', 'Bed to bathroom', 'bed', 'bathroom', 'To the bathroom door off the living room'),
      route('bed-dining', 'Bed to dining table', 'bed', 'dining', 'To the shared table'),
      route('living-entrance', 'Living room to the front door', 'living', 'door-inside', 'The way out'),
      route('entrance-bed', 'Front door to bed', 'landing', 'bed', 'The way in'),
    ],
  };
}

export type DemoKey = 'reyes' | 'santos' | 'delacruz';
export const DEMO_PLANS: Record<DemoKey, () => PlanSpec> = { reyes: reyesPlan, santos: santosPlan, delacruz: delaCruzPlan };
