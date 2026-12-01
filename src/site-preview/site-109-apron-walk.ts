import { podiumAt, podiumUV, RETAIL_THREE_PLAN } from './site-109-podium-layout';

export const retailAt = podiumAt;
export const RETAIL_WALK_HALF_WIDTH = 1.10; // metres, including the stone edging

// Offset the actual two exterior walls, with the same narrow plinth reveal
// on either side of their square corner. Preserve the gate and lift junctions.
const [east,south] = podiumUV(RETAIL_THREE_PLAN[2]);
const [west,north] = podiumUV(RETAIL_THREE_PLAN[0]);
const offset = (RETAIL_WALK_HALF_WIDTH + .22) / .52;
export const RETAIL_WALK_LINES = ([
  [west-3.8,south+offset], [east+offset,south+offset], [east+offset,north+2.5],
] as const).map(retailAt);

export const LIFT_WALK_JUNCTION = [398.3,493.4] as const;
export const AUX_109 = {
  retailWalk: [[386.4,504],[393.3,498.3],LIFT_WALK_JUNCTION,
    podiumAt([west-18.5,south+offset+.85]), podiumAt([west-11.5,south+offset+.38]), ...RETAIL_WALK_LINES],
} as const;
