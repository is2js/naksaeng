type Point = readonly [number, number];

// The exported 109 wings 1–3 all have a -43° front in north-up plan pixels
// (art/site-preview/layout.v1.json). Keep the existing south corner as datum:
// the approach is fixed, the podium is registered to the tower, not vice versa.
const angle = -43 * Math.PI / 180;
export const podiumAxis: Point = [Math.cos(angle), Math.sin(angle)];
const [cx, cz] = podiumAxis;
export const podiumAt = ([u, v]: Point): Point => [415.8 + u*cx-v*cz, 475.8 + u*cz+v*cx];
export const podiumUV = ([x, z]: Point): Point =>
  [(x-415.8)*cx+(z-475.8)*cz, -(x-415.8)*cz+(z-475.8)*cx];

// Both rear edges tuck slightly inside the 109 plinth rather than leaving a
// strip of background lawn between structures. The long creek-side wing keeps
// the plan's original setbacks and a clear planted verge beside the sidewalk.
const towerJoin = -42.55;
export const COMMUNITY_TWO_PLAN = ([
  [0,towerJoin],[0,0],[-16.65,0],[-16.65,-12.5],[-61.8,-12.5],
  [-61.8,-85.4],[-54.75,-85.4],[-54.75,-130],[-48.5,-130],
  [-48.5,-141.5],[-33.8,-141.5],[-33.8,-134.5],[-29.65,-134.5],
  [-29.65,-84],[-35.3,-84],[-35.3,-52.7],[-29.3,-52.7],[-29.3,-46],
  [-19.7,-46],[-19.7,towerJoin],
] as const).map(podiumAt);

// One exact party wall with Community II, not a slit between two plinths.
export const RETAIL_THREE_PLAN = ([
  [0,towerJoin],[7.85/.52,towerJoin],[7.85/.52,0],[0,0],
] as const).map(podiumAt);
