import { plateUvToGrid, worldToPlateUv } from '../assets/terrainPlates';
import { gridToWorld } from '../engine/isometric';
import { Unit } from '../types';

export type Point = { x: number; y: number };
export type FormationSlot = { behind: number; side: number; coversTail?: boolean; pace?: number };
export type Rescue = { herder: Unit; route: Point[]; stage: 'approach' | 'return' };
export type SuccothEscortPhase =
  | 'choose'
  | 'walking'
  | 'waiting'
  | 'esau_escort_choice'
  | 'onward'
  | 'ready_house'
  | 'ready_booths'
  | 'done';

export type SuccothEscortAction =
  | 'short'
  | 'wide'
  | 'onward'
  | 'pace'
  | 'wait'
  | 'rescue'
  | 'decline_guards'
  | 'accept_guards'
  | 'build_house'
  | 'build_booths'
  | 'build';

export type MemberState = '跟随中' | '落后' | '已会合' | '已到营地';
export type StrainTier = '从容' | '吃力' | '濒危';

export const SUCCOTH_ROLES = {
  child: '幼童约瑟',
  cattle: '乳牛',
  sheep: '母羊与羊羔',
} as const;

export const CAMP_RADIUS = 30.5;
export const FLOCK_MARGIN = 3.3;
export const LAG_DISTANCE = 2.35;
export const REJOIN_DISTANCE = 0.85;

function point(u: number, v: number): Point {
  const { gx, gy } = plateUvToGrid('near_east', u, v);
  return { x: gx, y: gy };
}

// The landmark marks the confluence area. Keep the walk and camp on its dry south bank.
export const SUCCOTH_CAMP = point(0.3264, 0.4990);
export const SUCCOTH_DEPARTURE = point(0.3448, 0.5022);
export const CROSSROADS = point(0.332, 0.5008);
export const ROUTES = {
  short: [point(0.3402, 0.5008), point(0.3359, 0.4996), point(0.3341, 0.5000), CROSSROADS],
  wide: [point(0.3405, 0.5034), point(0.3360, 0.5032), point(0.3336, 0.5038), CROSSROADS],
};
export const APPROACH = [point(0.3299, 0.4998), point(0.3277, 0.4992)];

// Minimum dry centerline on the rendered south bank, with room for the north flank.
const SOUTH_BANK = [
  { u: 0.321, v: 0.4984 },
  { u: 0.326, v: 0.4985 },
  { u: 0.332, v: 0.4993 },
  { u: 0.338, v: 0.5002 },
  { u: 0.346, v: 0.5040 },
  { u: 0.356, v: 0.5070 },
];

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function placeSuccothSlot(origin: Point, behind: number, side: number): Point {
  // Bend the whole cross-section at this longitude, preserving room between lanes.
  const rear = behind * Math.SQRT1_2;
  const flank = side * Math.SQRT1_2;
  const { wx, wy } = gridToWorld(origin.x + rear, origin.y - rear);
  const { u, v } = worldToPlateUv('near_east', wx, wy);
  const bankU = Math.max(SOUTH_BANK[0].u, Math.min(u, SOUTH_BANK[SOUTH_BANK.length - 1].u));
  const right = Math.max(1, SOUTH_BANK.findIndex((bank) => bank.u >= bankU));
  const high = SOUTH_BANK[right];
  const low = SOUTH_BANK[right - 1];
  const t = (bankU - low.u) / (high.u - low.u);
  const dryV = low.v + (high.v - low.v) * t;
  const center = v >= dryV ? { x: origin.x + rear, y: origin.y - rear } : point(u, dryV);
  return {
    x: center.x + flank,
    y: center.y + flank,
  };
}

export const SUCCOTH_FLOCKS = {
  sheep: [
    { behind: 8.9, side: 2.7, count: 48 },
    { behind: 10.2, side: 6.1, count: 74 },
    { behind: 12.4, side: 3.3, count: 58 },
    { behind: 13.8, side: 6.8, count: 68 },
    { behind: 15.7, side: 2.9, count: 81 },
    { behind: 17.2, side: 6.25, count: 59 },
    { behind: 19.2, side: 3.0, count: 65 },
    { behind: 20.5, side: 6.2, count: 56 },
    { behind: 22.6, side: 3.6, count: 74 },
    { behind: 24.7, side: 5.3, count: 73 },
  ],
  cattle: [
    { behind: 14.8, side: 11.3, count: 50 },
    { behind: 18.4, side: 10.8, count: 54 },
    { behind: 21.9, side: 11.8, count: 59 },
    { behind: 25.0, side: 10.9, count: 54 },
    { behind: 28.3, side: 7.5, count: 53 },
    { behind: 28.8, side: 12.1, count: 58 },
    { behind: 31.2, side: 10.3, count: 62 },
  ],
};

export function rowSlot(
  index: number,
  columns: number,
  start: number,
  depth: number,
  width: number
): FormationSlot {
  const column = index % columns;
  const row = Math.floor(index / columns);
  return {
    behind: start + row * depth + (column % 2) * 0.21 + ((index * 7) % 9 - 4) * 0.063,
    side: (column - (columns - 1) / 2) * width + ((index * 5) % 7 - 3) * 0.075,
  };
}

export function sampleRoute(start: Point, waypoints: Point[]): Point[] {
  return waypoints.flatMap((end, i) => {
    const from = waypoints[i - 1] ?? start;
    const steps = Math.max(1, Math.ceil(distance(from, end) / 1.6));
    return Array.from({ length: steps }, (_, j) => {
      const t = (j + 1) / steps;
      return { x: from.x + (end.x - from.x) * t, y: from.y + (end.y - from.y) * t };
    });
  });
}

export const HERDER_SLOTS: FormationSlot[] = [
  { behind: 3.17, side: 3.35, coversTail: true },
  { behind: 4.4, side: -2.9 },
  { behind: 10.4, side: 0.6, coversTail: true },
  { behind: 15.7, side: 8.5, coversTail: true },
  { behind: 22.5, side: 13.7, coversTail: true },
  { behind: 26.6, side: 7.3, coversTail: true },
  { behind: 32.8, side: 11.8, coversTail: true },
];

export function remaining(unit: Unit, path = unit.path): number {
  let total = 0;
  let previous: Point = unit;
  for (const step of path) {
    total += distance(previous, step);
    previous = step;
  }
  return total;
}
