import type { Obstacle, Terrain } from "../voyage";

// Rex as numbers: how large he is, and the way flown round him. Nothing here draws, and nothing here reads the
// journey's map (worlds/voyage.ts reads this), so the king, his air, the path of light and the gate at his crown
// are all worked out together: change G and everything that belongs to him grows with it.
//
// Two sizes live here side by side, and that is the whole trick of him:
//   u (KS metres)   the painter's sketch unit. He, his globe, the dark sphere, the shells of his sky and the way
//                   round him are all measured in it: the crown's points stand 265 u over the water.
//   metres          whatever the eye knows the size of (trees, birds, angels, a course of stone, a lit window)
//                   keeps its own size however large he becomes.

export const Q = 1.42; // (the first enlargement: 1270 m to the points of his crown)
export const G = 2.4; // (and this one: three kilometres)
export const W = Q * G; // whatever is laid out round him, against the numbers it was first written with
export const KS = 3.4 * W;
export const SS = 4.4 * W;

// he stands here (his axis), on the water
export const REX_AT = { x: 0, z: -710 };

// The gate: a great arch on his deck before the crown. The opening is GATE_HALF to either hand of the gate's middle,
// GATE_RISE above it and GATE_SILL below (worlds/portal.tsx OPENING.rex). It has not grown with him: a doorway is a
// thing of known size, and any wider it would show past the edges of the still that stands in it from afar.
const DECK_U = 236;
const GATE_Z = 31; // u before his axis
export const GATE_HALF = 110;
export const GATE_RISE = 200;
export const GATE_SILL = 50;
export const REX_OPENING: [number, number, number] = [GATE_HALF, GATE_RISE, GATE_SILL];
const GATE_Y = DECK_U * KS + GATE_SILL + 2;

const ENTRY_Z = 265; // u: from here the lens holds him to the foot of his shoulders and no higher
const at = (x: number, z: number, y: number): [number, number, number] => [Math.round((REX_AT.x + x * KS) * 10) / 10, Math.round((REX_AT.z + z * KS) * 10) / 10, Math.round(y * 10) / 10];
const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// How far from his axis the way runs at a height (u): hard by the buttresses of his body, out round the swell of his
// shoulders, and in again close under his jaw. The wall of him must never be further off than an eighth of its own
// distance from the axis, or it slides out of the lens to the left and he is not there at all.
const wayR = (y: number) => 58 + 12 * ease(108, 124, y) - 20 * ease(154, 178, y);

// Twice round him, as [angle from his front, distance from his axis, height] (u), climbing at one slow steady slope from
// his right side to his left
export const REX_ROUND: [number, number, number][] = [];
{
  const a0 = 1.27;
  const a1 = Math.PI * 3.5;
  const n = 960;
  let y = 84;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    if (i % 16 === 0) REX_ROUND.push([a, wayR(y), y]);
    y += (0.2 * wayR(y) * (a1 - a0)) / n;
  }
}

// The way: low over the water toward his feet, the whole height of him lost overhead; up past the blade of light to
// his right side; twice round him, climbing, with the wall of him close on the left hand all the way; past his cheek,
// out in front of him, and a turn to the left that brings him back into the lens; and straight at his face, over the
// brow and level in through the arch.
function way() {
  const p: [number, number, number][] = [];
  const g = GATE_Y / KS;
  // in over the water
  for (const [x, z, y] of [
    [0, ENTRY_Z, 5],
    [0.5, 245, 4.4],
    [1.5, 222, 4.4],
    [3, 202, 5.2],
    [6.5, 182, 9.5],
  ])
    p.push(at(x, z, y * KS));
  // the climb to his right side: straight at the tangent of the turn round him
  const [a0, r0, y0] = REX_ROUND[0];
  const t0 = [Math.sin(a0) * r0, Math.cos(a0) * r0];
  for (const t of [0.13, 0.27, 0.41, 0.55, 0.69, 0.82, 0.93]) p.push(at(6.5 + (t0[0] - 6.5) * t, 182 + (t0[1] - 182) * t, (9.5 + (y0 - 9.5) * t) * KS));
  for (const [a, r, y] of REX_ROUND) p.push(at(Math.sin(a) * r, Math.cos(a) * r, y * KS));
  // on past his cheek, round to the left and back to face him, still climbing (but not until it is
  // out from under the brow, which hangs over his neck from 216 u); level from before the brow
  const [, r1, y1] = REX_ROUND[REX_ROUND.length - 1];
  const R = r1 / 2;
  const cz = 78;
  const out: [number, number][] = [[-r1, 14], [-r1, 30], [-r1, 46], [-r1, 62]];
  for (let i = 0; i <= 10; i++) out.push([-R - Math.cos((i / 10) * Math.PI) * R, cz + Math.sin((i / 10) * Math.PI) * R]);
  const run = 78 + Math.PI * R;
  let d = 0;
  let [px, pz] = [-r1, 0];
  for (const [x, z] of out) {
    d += Math.hypot(x - px, z - pz);
    [px, pz] = [x, z];
    p.push(at(x, z, (y1 + (g - y1) * ease(12, run, d)) * KS));
  }
  for (const z of [68, 58, 49, 40]) p.push(at(0, z, GATE_Y));
  p.push(at(0, GATE_Z, GATE_Y), at(0, GATE_Z - 4, GATE_Y));
  return p;
}
export const REX_PATH = way();
export const REX_ENTRY = { x: 0, z: REX_PATH[0][1], above: REX_PATH[0][2], yaw: 0 };
export const REX_GATE = { x: 0, z: REX_AT.z + GATE_Z * KS, above: GATE_Y, yaw: 0 };

// the dark sphere; he himself to the slope of his shoulders; and his neck, as high as the deck of his head (so the way
// over it is clear)
export const REX_OBSTACLES: Obstacle[] = [
  { x: REX_AT.x, z: REX_AT.z, r: 82 * KS, h: 82 * KS, bell: true },
  { x: REX_AT.x, z: REX_AT.z, r: 52 * KS, h: 158 * KS },
  { x: REX_AT.x, z: REX_AT.z, r: 44 * KS, h: 230 * KS },
];

// Low islands on either hand of the way in, each the size an island is, one beyond another toward his feet: the eye
// goes from trees it could touch to the same trees no larger than grass, and he begins behind the last of them.
// [x, z, radius, height over the bed]
export const REX_ISLES: [number, number, number, number][] = [
  [-190, REX_ENTRY.z - 560, 95, 15],
  [270, REX_ENTRY.z - 760, 105, 12.5],
  [-420, REX_ENTRY.z - 1050, 130, 12],
  [-215, REX_ENTRY.z - 1500, 90, 11.5],
  [430, REX_ENTRY.z - 1720, 120, 12],
  [-520, REX_ENTRY.z - 2060, 130, 12],
];
export const REX_TERRAIN: Terrain = {
  base: -7,
  sines: [
    [0.015, 0.009, 0.2, 0.8],
    [-0.01, 0.019, 1.4, 0.6],
  ],
  bumps: REX_ISLES,
  rim: [1, 2, 0],
};
export const REX_CANVAS = { x: -118, z: REX_ENTRY.z - 520, yaw: 0.6 };
