import { BUNDANG_55B_GEOMETRY_REVISION } from './bundang-55b-geometry';
import { BUNDANG_EXACT_GEOMETRY_REVISION } from './bundang-exact-source';
import type { ApartmentGeometry, ApartmentInteriorProp } from './types';

type Point = [number, number];
type Size = [number, number, number];
const spot = 'ceiling-smart-downlight', panel = 'ceiling-flush-panel';
const spotSize: Size = [.105, .105, .035], panelSize: Size = [.52, .52, .035];

function lightingFixtures(geometry: ApartmentGeometry, unit: string, smart: boolean) {
  const lights: ApartmentInteriorProp[] = [];
  const height = Number(geometry.clearHeightMeters) || 2.3;
  const add = (key: string, assetId: string, room: string | undefined, xy: Point, size: Size,
    yawDeg = 0, mount = height - size[2]) => {
    const wall = assetId === 'bedroom-smart-display-switch';
    lights.push({ id: `${unit.toLowerCase()}-light-${smart ? 'smart' : 'base'}-${key}`, assetId, roomZoneId: room,
      positionMeters: xy, dimensionsMeters: size, yawDeg, mountHeightMeters: mount,
      installationRole: wall ? 'lighting-switch' : 'ceiling-light', fixedOptionLayout: true,
      collisionMode: 'visual-only', measurementObstacle: false,
      ...(smart ? { sourceOptionId: 'smart-lighting-package' } : { baseProvided: true }) });
  };
  const points = (key: string, room: string | undefined, xy: Point[]) =>
    xy.forEach((point, i) => add(`${key}-${i + 1}`, spot, room, point, spotSize));
  const curtain = (openingId: string, inward: Point) => {
    const opening = geometry.openings?.find(o => o.id === openingId && o.type === 'window');
    if (!Array.isArray(opening?.a) || !Array.isArray(opening.b)) return;
    const [a, b] = [opening.a, opening.b] as Point[];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    add('curtain', 'ceiling-curtain-cove', 'living',
      [(a[0] + b[0]) / 2 + inward[0] * .21, (a[1] + b[1]) / 2 + inward[1] * .21],
      [length - .08, .12, .055], Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI);
  };
  return { lights, add, points, curtain };
}

/** Field-board arrangement mapped to each measured shell (preview, not survey
 * coordinates). Only local metres here: the apartment owns mirroring/rotation. */
export function previewBundangCeilingLighting(
  geometry: ApartmentGeometry, unit: string, smart: boolean,
): ApartmentInteriorProp[] | null {
  if (unit === '55B') return preview55BCeilingLighting(geometry, unit, smart);
  if (geometry.bundangGeometryRevision !== BUNDANG_EXACT_GEOMETRY_REVISION
    || (unit !== '51A' && unit !== '55A' && unit !== '59A')) return null;
  const { lights, add, points, curtain } = lightingFixtures(geometry, unit, smart);
  type Bounds = [number, number, number, number];
  const room = (id: string) => geometry.roomZones?.find(r => r.id === id)?.boundsMeters as Bounds | undefined;
  const inRoom = ([x, y, ex, ey]: Bounds, u: number, v: number): Point => [x + u * (ex - x), y + v * (ey - y)];
  const living = room('living'), kitchen = room('kitchen-dining');
  const bedCount = unit === '59A' ? 3 : 2;
  const side = geometry.kitchenFixtures?.find(f => f.id === 'kitchen-side-base-cabinet')?.boundsMeters as Bounds | undefined;
  if (!living || !kitchen || !side) return null;
  for (let i = 1; i <= bedCount; i++) {
    const bounds = room(`bedroom-${i}`);
    if (!bounds) return null;
    add(`bed-${i}`, panel, `bedroom-${i}`, inRoom(bounds, .5, .5), panelSize);
  }
  // The three plans have the kitchen window on the north facade. In 51A
  // the short return of the L counter is west, not east as it is in 55/59A.
  points('kitchen', 'kitchen-dining', [
    ...[.15, .45, .75].flatMap(v => [.31, .71].map(u => inRoom(kitchen, u, v))),
    inRoom(side, .50, .64),
  ]);
  const { hall, switches } = southWindowLayout[unit];
  points('hall', undefined, smart ? hall : hall.slice(0, 1));
  if (!smart) {
    add('living', panel, 'living', inRoom(living, .5, .52), panelSize);
    return lights;
  }
  for (const [i, u] of [.13, .87].entries()) {
    points(`edge-${i}`, 'living', [.84, .58, .32].map(v => inRoom(living, u, v)));
  }
  // Pairs run parallel to the south glass; dots in each pair are 17 cm apart.
  for (const [i, u] of [.32, .68].entries()) {
    points(`pair-${i}`, 'living', [.36, .63].flatMap(v => {
      const [x, y] = inRoom(living, u, v);
      return [[x - .085, y], [x + .085, y]] as Point[];
    }));
  }
  for (const i of [1, 2]) {
    const bounds = room(`bathroom-${i}`);
    if (bounds) points(`bath-${i}`, `bathroom-${i}`, [inRoom(bounds, .44, .69)]);
  }
  curtain('outer-south-living-window', [0, -1]);
  switches.forEach(([id, xy, yaw]) => {
    add(`switch-${id}`, 'bedroom-smart-display-switch', id, xy, [.12, .03, .18], yaw, 1.15);
  });
  return lights;
}

/** Unlabelled circulation and switch points traced to the *calibrated* walls,
 * on the room side of the door jamb (not in a doorway or service shaft). */
const southWindowLayout: Record<'51A' | '55A' | '59A', {
  hall: Point[]; switches: Array<[string, Point, number]>;
}> = {
  '51A': { hall: [[2.34, 5.28], [3.91, 5.28], [5.72, 5.28]], switches: [
    ['living', [6.79, 6.09], 90], ['bedroom-1', [6.95, 6.09], -90], ['bedroom-2', [1.55, 5.932], 0],
  ] },
  '55A': { hall: [[9.47, 5.03], [8.02, 5.03], [6.53, 5.03]], switches: [
    ['living', [3.565, 6.08], -90], ['bedroom-1', [3.405, 6.08], 90], ['bedroom-2', [10.42, 5.641], 0],
  ] },
  '59A': { hall: [[10.13, 5.18], [8.42, 5.18], [6.78, 5.18]], switches: [
    ['living', [3.565, 6.27], -90], ['bedroom-1', [3.405, 6.27], 90],
    ['bedroom-2', [8.56, 5.82], 0], ['bedroom-3', [11.24, 5.82], 0],
  ] },
};

/** Approved 55B west-window prototype. Keep its positions and saved IDs. */
function preview55BCeilingLighting(
  geometry: ApartmentGeometry, unit: string, smart: boolean,
): ApartmentInteriorProp[] | null {
  if (geometry.bundangGeometryRevision !== BUNDANG_55B_GEOMETRY_REVISION) return null;
  const { lights, add, points, curtain } = lightingFixtures(geometry, unit, smart);

  add('bed-1', panel, 'bedroom-1', [1.58, 1.72], panelSize);
  add('bed-2', panel, 'bedroom-2', [8.88, 6.12], panelSize);
  // Six repeated marks in the kitchen plus the separate mark at the worktop.
  points('kitchen', 'kitchen-dining', [
    [3.85, 5.55], [4.58, 5.55], [3.85, 6.95], [4.58, 6.95],
    [3.85, 8.35], [4.58, 8.35], [5.03, 7.80],
  ]);
  // The open circulation strip is part of the floor but has no named room polygon.
  points('hall', undefined, smart ? [[7.68, 4.10], [5.80, 4.10], [3.90, 4.10]] : [[7.68, 4.10]]);
  if (!smart) {
    add('living', panel, 'living', [1.47, 5.38], panelSize);
    return lights;
  }

  // Three singles on either side of the tray. Each of the four central symbols
  // consists of two closely spaced points, not a single oversized luminaire.
  for (const [index, y] of [3.88, 6.85].entries()) {
    points(`edge-${index}`, 'living', [[.08, y], [1.28, y], [2.48, y]]);
  }
  for (const [index, x] of [1.05, 2.26].entries()) {
    points(`pair-${index}`, 'living', [4.66, 6.08].flatMap((y): Point[] => [[x, y - .085], [x, y + .085]]));
  }
  points('bath-1', 'bathroom-1', [[4.16, 2.51]]);
  points('bath-2', 'bathroom-2', [[9.27, 3.58]]);
  // Length and axis belong to the actual living opening, not its screen projection.
  curtain('outer-west-living-window', [1, 0]);
  for (const [room, xy, yaw] of [
    ['living', [2.05, 3.54], 0], ['bedroom-1', [2.05, 3.38], 180],
    ['bedroom-2', [8.72, 4.88], 0],
  ] as const) add(`switch-${room}`, 'bedroom-smart-display-switch', room, [...xy], [.12, .03, .18], yaw, 1.15);
  return lights;
}
