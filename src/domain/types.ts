// Canonical spatial model. Units: centimetres everywhere. Plan axes: x east, y south (y-down).
// 3D maps plan (x, y) to world (x, z) at 1 unit = 1 m. Heading/rotation: radians unless a field says degrees.

export interface Pt { x: number; y: number }
export interface Pose extends Pt { h: number }                 // h = heading radians, 0 = +x (east), PI/2 = +y (south)
export interface Rect { cx: number; cy: number; hw: number; hh: number; rot: number } // half extents; rot radians (clockwise on screen)

export type RoomId = string;

export interface Wall { id: string; a: Pt; b: Pt; t: number; h: number; exterior: boolean }

export type OpeningKind = 'door' | 'arch' | 'window';
export interface Opening {
  id: string; wallId: string; kind: OpeningKind; label: string;
  at: number;            // centre, cm along the wall from a
  width: number;         // RECORDED clear opening, cm (jamb to jamb)
  height: number; sill: number;
  swing?: { hinge: 'a' | 'b'; into: 1 | -1 };   // door leaf swing: side of wall (1 = left of a->b)
  out?: Pt;                                      // unit vector pointing outside, only on openings that lead outdoors
}

export interface Room { id: RoomId; name: string; x: number; y: number; w: number; h: number; floor: 'wood' | 'tile' | 'cement'; anchor: Pose; illustrative?: boolean }

export type FurnitureKind =
  | 'sofa' | 'tv-unit' | 'dining-set' | 'fridge' | 'counter' | 'bed' | 'bedside' | 'wardrobe' | 'fan' | 'plant'
  | 'slippers' | 'toilet' | 'sink' | 'shower' | 'desk' | 'console' | 'basket' | 'rug' | 'table' | 'cabinet' | 'chair';

export interface Placement { x: number; y: number; rot: number }    // rot degrees: 0 | 90 | 180 | 270
export type Layout = Record<string, Placement>

export interface FurnitureDef {
  id: string; kind: FurnitureKind; label: string;
  w: number; d: number; h: number;       // footprint (collision) width x depth, height. cm
  movable: boolean; collide: boolean;
  room: RoomId; home: Placement;
}

export interface Step { id: string; x: number; y: number; w: number; d: number; height: number; label: string }

/** Where a patient parking pose is. Positions follow rooms, furniture and doors, so editing the plan never orphans an anchor. */
export type AnchorDef = { id: string; label: string } & (
  | { kind: 'room'; roomId: RoomId; fx: number; fy: number; h: number }                        // fx, fy: fraction of the room's interior
  | { kind: 'furniture'; furnitureId: string; lx: number; ly: number; lh: number;              // local offset (cm) and heading (rad) in the furniture's own frame
      alt?: { when: 'bedroomRelocated'; furnitureId: string; lx: number; ly: number; lh: number } }
  | { kind: 'opening'; openingId: string; dist: number }                                       // dist cm along the wall normal (positive = towards the outside)
);
export interface RouteDef { id: RouteId; label: string; from: string; to: string; blurb: string }

export interface House {
  walls: Wall[]; openings: Opening[]; rooms: Room[]; furniture: FurnitureDef[]; step: Step | null;
  anchors: AnchorDef[]; routes: RouteDef[]; plates: { x: number; y: number; w: number; h: number }[];
  scenarioOnly: Record<string, 'hallwayObstructed'>;
  partial: boolean;                                    // quick-route model: only the recorded journey is represented
  bounds: { x0: number; y0: number; x1: number; y1: number };   // interior + exterior extents incl. the landing
}

export interface Wheelchair { width: number; length: number; margin: number; maxThreshold: number }   // cm. margin = extra clearance each side (scenario input)

/** Hypothetical structural modifications. They never change the recorded values; they are scenario overlays. */
export interface Structural { openingWidth: Record<string, number>; stepHeight: number | null }

export interface Assumptions {
  andreaUnavailable: boolean;
  transportUnavailable: boolean;
  bedroomRelocated: boolean;
  hallwayObstructed: boolean;
  wheelchairWidth: number | null;
}

export type RouteId = string;
export type AnchorId = string;

export type RouteLabel =
  | 'No obstruction found in this model' | 'Modeled obstruction' | 'Missing measurements'
  | 'Unsupported movement' | 'No modeled route found' | 'Calculation requires review';
export type ObstructionKind = 'doorway' | 'furniture-gap' | 'step' | 'turning' | 'destination' | 'start' | 'unreachable';

export interface Obstruction {
  id: string; kind: ObstructionKind;
  at: Pt; a: Pt; b: Pt;                        // measured gap segment (a to b); at = midpoint
  clearCm: number; requiredCm: number; shortfallCm: number;
  obstacleIds: string[];                       // wall piece / furniture ids
  furnitureIds: string[]; openingId?: string;
  permanent: boolean;                          // architectural: only changes if measured geometry changes
  message: string;
}

export interface PathKey { x: number; y: number; h: number; s: number; move: 'fwd' | 'rev' | 'turn' }

export interface RouteResult {
  routeId: RouteId; from: Pose; to: Pose;
  status: 'available' | 'obstructed' | 'measurement' | 'unsupported' | 'noroute' | 'review';
  label: RouteLabel;
  reviewNeeded: boolean;
  path: PathKey[];                              // when obstructed: the approach up to the stop pose
  stopIndex: number;                            // last key the chair reaches
  obstructions: Obstruction[];
  turnAtGoalCm: number | null;                  // free turning diameter measured at the destination (cm), null if not evaluated
  turnNeededCm: number;
  notes: string[];
  lengthCm: number;
}
