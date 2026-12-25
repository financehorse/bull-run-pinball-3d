/** The two extra floors: the glass Rooftop above Midtown, and the Dark Pool under the Trading Floor. */
import {
  bank, cage, chute, CX, flip, LA, LB, LG, light, LR, LV, METAL, mir, mouth, onFloor, poly, POOL, post, rail, ROOF, seg, sensor, shelf, solid, STREET, target,
  type BumperDef, type FlipperDef, type InsertDef, type PocketDef, type RailDef, type RotorDef, type SensorDef, type TargetDef,
} from './base';

/* ================= The Rooftop ================= */
onFloor(ROOF);
export const ROOF_BOX = { x0: 20, x1: 80, y0: 126, y1: 193 };
export const roofFlippers: FlipperDef[] = [
  flip('RL', CX - 8.2, 137, 1, 6.5, 0.95, 0.55, 38, -36, 24), flip('RR', CX + 8.2, 137, -1, 6.5, 0.95, 0.55, 38, -36, 24),
];
const EDGE = { style: 'blue' as const, surf: METAL };
for (const f of roofFlippers) {
  const x = f.side === 1 ? 20 : 80, y = shelf(f, x, EDGE), fx = (v: number) => (f.side === 1 ? v : mir(v));
  poly([[x, y], [x, 184], [fx(29), 193]], EDGE);
  // Rails under the flippers, so a missed ball always finds the chute
  poly([[fx(39.6), 137.6], [fx(43.4), 131.5], [fx(43.4), 126.5]], { style: 'hidden', surf: METAL });
}
seg(29, 193, 71, 193, EDGE);
export const HELIPAD = { x: CX, y: 182 };
cage(HELIPAD.x, HELIPAD.y, 'gold');
/** I-P-O, across the top left corner. */
export const IPO: TargetDef[] = bank('ipo', 3, 20.6, 183.3, 0.7071, 0.7071, 2.6, 3.7, 1.6, -1);
solid(IPO);
const coasterMouth = mouth(68.5, 168, 0.3, 1);
chute(coasterMouth, 'red', -1, 10);
export const roofBumpers: BumperDef[] = [
  { floor: ROOF, x: 35, y: 172, r: 2.2, label: 'MOON', kick: 110, color: 'gold' },
  { floor: ROOF, x: 62, y: 186.4, r: 2, label: 'LAMBO', kick: 100, color: 'green' },
];
export const roofPockets: PocketDef[] = [{ id: 'helipad', floor: ROOF, ...HELIPAD, kx: 0, ky: -70, spread: 16, hw: 2.2 }];
/** The Black Swan circles here. */
export const NEST = { x: CX, y: 164.5, r: 5, sway: 8 };
post(NEST.x, NEST.y, 3.2, { id: 'bossNest', style: 'hidden', off: true, kick: 130, surf: { e: 0.5, mu: 0.05 }, moves: true, h: 9 });
export const roofLights: InsertDef[] = [
  light('helipad', CX, 173.4, 'arrow', LA), light('coaster', 67, 162.4, 'arrow', LR, { rot: -17 }),
  ...IPO.map((t, i) => light('ipo' + i, t.x + 1.9, t.y - 1.9, 'dot', LG, { size: 0.95 })),
];

/* ================= The Dark Pool ================= */
onFloor(POOL);
export const POOL_BOX = { x0: 18, x1: 82, y0: 6, y1: 93 };
export const poolFlippers: FlipperDef[] = [
  flip('DL', CX - 8.6, 24, 1, 7, 0.95, 0.55, 40, -34, 26), flip('DR', CX + 8.6, 24, -1, 7, 0.95, 0.55, 40, -34, 26),
];
const DEEP = { style: 'violet' as const, surf: METAL };
for (const f of poolFlippers) {
  const x = f.side === 1 ? 18 : 82, y = shelf(f, x, DEEP), fx = (v: number) => (f.side === 1 ? v : mir(v));
  poly([[x, y], [x, 84], [fx(27), 93]], DEEP);
  poly([[fx(39.2), 24.6], [fx(43.4), 18], [fx(43.4), 12]], { style: 'hidden', surf: METAL });
}
seg(27, 93, 73, 93, DEEP);
/** The Abyss: the lock at the back. */
export const ABYSS = { x: CX, y: 82 };
cage(ABYSS.x, ABYSS.y, 'violet');
/** D-A-R-K, two on each wall. */
export const DARK: TargetDef[] = [target('dark0', 18.75, 55, 1, 0, 1.7), target('dark1', 18.75, 60, 1, 0, 1.7), target('dark2', 81.25, 60, -1, 0, 1.7), target('dark3', 81.25, 55, -1, 0, 1.7)];
solid(DARK);
const hatchMouth = mouth(32.5, 60, -0.2, 1);
chute(hatchMouth, 'green', 1, 10);
/** A stretch of the back wall that sounds hollow. */
export const HOLLOW: TargetDef = target('hollow', 77.4, 88.4, -0.7071, -0.7071, 2.6);
solid([HOLLOW]);
export const SONAR: RotorDef = { id: 'sonar', floor: POOL, x: 68.5, y: 61, len: 4.6, blades: 2, ease: 1.3, drive: 0.6 };
export const poolBumpers: BumperDef[] = [
  { floor: POOL, x: 38, y: 76, r: 2.3, label: 'WASH', kick: 120, color: 'blue' },
  { floor: POOL, x: 62, y: 76, r: 2.3, label: 'SPOOF', kick: 120, color: 'red' },
];
export const poolPockets: PocketDef[] = [{ id: 'abyss', floor: POOL, ...ABYSS, kx: 0, ky: -70, spread: 16, hw: 2.2 }];
/** Where The Whale comes up for air. */
export const DEEP_SPOT = { x: CX, y: 59, r: 6.2, sway: 8 };
post(DEEP_SPOT.x, DEEP_SPOT.y, 4, { id: 'bossDeep', style: 'hidden', off: true, kick: 140, surf: { e: 0.5, mu: 0.05 }, moves: true, h: 9 });
export const upperRails: RailDef[] = [
  // Missed in the Dark Pool: a tube back up to the right inlane.
  rail('tube', 'tunnel', 'violet', POOL, STREET, mouth(CX, 16, 0, -1, 6), [[50, 16, -24], [50.6, 12.6, -24.6], [55, 9.4, -24], [64, 10, -22], [73, 14, -16], [79, 21, -8], [79, 30, -2], [76, 36, 2.6], [73.4, 36.4, 3], [73.2, 33.5, 2]], [0, -1], { power: 95, max: 40 }),
  // The Escape Hatch: straight up from the deep to Midtown.
  rail('hatch', 'lift', 'green', POOL, STREET, hatchMouth, [[32.5, 60, -24], [31.6, 64.4, -22.6], [30.2, 71, -18], [29, 80, -11], [30, 94, -7], [38, 108, -6], [52, 118, -5], [61, 128, -2], [64.6, 135, 2.6], [64.4, 138, 3.4], [63.4, 139.4, 3]], [-0.4, -1], { g: 0.3, max: 45, min: 20 }),
  // Behind the hollow wall. Nobody in Compliance has heard of it.
  rail('shell', 'tunnel', 'gold', POOL, STREET, null, [[77.4, 88.4, -24], [82, 96, -22], [88, 112, -14], [93, 140, -8], [94, 170, -8], [90, 200, -8], [80, 222, -6], [66, 238, -2], [56, 244.4, 2.4], [50, 245, 2.6]], [-1, -0.2], { power: 130, max: 40, min: 30 }),
];
export const upperSensors: SensorDef[] = [sensor('sounding', CX, 45, 14, 1)];
export const poolLights: InsertDef[] = [
  light('abyss', CX, 73.6, 'arrow', LV), light('hatch', 33.6, 54.4, 'arrow', LG, { rot: 11 }),
  ...DARK.map((t, i) => light('dark' + i, t.x + t.nx * 2.6, t.y, 'dot', LB, { size: 0.95 })),
  ...[0, 1].map(i => light('depth' + i, CX - 1.6 + i * 3.2, 70, 'dot', LV, { size: 0.8 })),
];
