/**
 * Street level: the Trading Floor in front, Midtown behind it and the Penthouse at the back.
 * Only the Trading Floor drains. Two side streets run down the outside of it: the Ticker Drop on
 * the left, a wall of pins, and Bond Alley on the right, a zigzag.
 */
import {
  arc, ARCH, bank, cage, chute, CORE_L, CORE_R, CX, D, dir, feed, flip, LA, LANE_WALL, LB, LG, light, LR, LW, METAL, mir, mouth, onFloor, PLUNGER_Y,
  poly, POOL, post, rail, ROOF, RUBBER, seg, sensor, shelf, SLOPE, solid, STREET, TABLE_W, target, WALL,
  type BumperDef, type FlipperDef, type InsertDef, type PocketDef, type Pt, type RailDef, type RotorDef, type SensorDef, type TargetDef,
} from './base';
onFloor(STREET);
const OUTER = { style: 'outer' as const, surf: METAL, h: 99 };

export const streetFlippers: FlipperDef[] = [
  flip('L', CX - 10.8, 14, 1, 8.6, 1.2, 0.7, 34.5), flip('R', CX + 10.8, 14, -1, 8.6, 1.2, 0.7, 34.5),
  flip('TL', 27.4, 82, 1, 7, 1, 0.6, 37, -62, -3), flip('TR', 72.6, 82, -1, 7, 1, 0.6, 37, -62, -3),
  flip('ML', CX - 8.6, 118, 1, 7, 0.95, 0.55, 40, -36, 24), flip('MR', CX + 8.6, 118, -1, 7, 0.95, 0.55, 40, -36, 24),
  flip('MS', 13, 166, 1, 7, 0.95, 0.55, 38, -38, 22),
  flip('PL', CX - 8.2, 202, 1, 6.5, 0.95, 0.55, 38, -38, 20), flip('PR', CX + 8.2, 202, -1, 6.5, 0.95, 0.55, 38, -38, 20),
  flip('PS', 11, 206, 1, 7, 0.95, 0.55, 38, -38, 20),
];
const F = Object.fromEntries(streetFlippers.map(f => [f.id, f])) as Record<string, FlipperDef>;

/* ---------- Outer walls, arch and plunger lane ---------- */
seg(0, 30, 0, ARCH.y, OUTER);
seg(TABLE_W, 0, TABLE_W, ARCH.y, OUTER);
arc(ARCH.x, ARCH.y, ARCH.r, 0, 180, OUTER);
seg(LANE_WALL, -8, LANE_WALL, ARCH.y, OUTER);
seg(100.3, PLUNGER_Y - 0.25, 103.7, PLUNGER_Y - 0.25, { style: 'hidden', surf: { e: 0.1, mu: 0.1 } });
/** One-way gate at the top of the plunger lane. */
export const GATE = { x1: 100, y1: 198.2, x2: 103.5, y2: 202.9 };
seg(GATE.x1, GATE.y1, GATE.x2, GATE.y2, { style: 'hidden', surf: METAL, oneWay: [-0.8, 0.6], r: 0.15, id: 'gate', h: 99 });

/* ================= The Trading Floor ================= */
const INNER_L = 25.4, INNER_R = 74.6;
/** Heights at which Midtown's floor meets the walls of the core. */
const shelfY = (f: FlipperDef, x: number): number => { const e = feed(f); return e.y + Math.abs(e.x - x) * SLOPE; };
const midWall = shelfY(F.ML, CORE_L);
seg(CORE_L, -8, CORE_L, midWall, { style: 'outer', surf: METAL });
seg(CORE_R, -8, CORE_R, midWall, { style: 'outer', surf: METAL });
post(CORE_L, midWall + 0.2, 0.45); post(CORE_R, midWall + 0.2, 0.45);
// Loop lanes. The left one opens into Midtown through a flap, the right one becomes the Express Line.
poly([[25.9, 66], [INNER_L, 70], [INNER_L, shelfY(F.ML, INNER_L)]], { surf: METAL, style: 'green' });
poly([[74.1, 66], [INNER_R, 70], [INNER_R, shelfY(F.MR, INNER_R)]], { surf: METAL, style: 'red' });
/** Sprung flaps. Shots pass up through them. The first two throw falling balls clear of the outlane, the third lets the Ticker Loop up into Midtown. */
export const FLAPS = [{ x1: 20.3, y1: 64.5, x2: 23.7, y2: 60.6 }, { x1: 79.7, y1: 64.5, x2: 76.3, y2: 60.6 }];
FLAPS.forEach((f, i) => seg(f.x1, f.y1, f.x2, f.y2, { style: 'hidden', r: 0.15, id: 'flap' + i, surf: { e: 0.5, mu: 0.02 }, oneWay: [i ? -0.75 : 0.75, 0.66] }));
{ const a = shelfY(F.ML, 20.2), b = shelfY(F.ML, INNER_L); FLAPS.push({ x1: 20.2, y1: a, x2: INNER_L, y2: b });
  seg(20.2, a, INNER_L, b, { style: 'hidden', r: 0.2, id: 'flap2', surf: METAL, oneWay: [Math.sin(28 * D), Math.cos(28 * D)] }); }

const bullPts: [number, number, number][] = [
  [34.5, 60, 0], [33.9, 64, 1.2], [33.1, 69.5, 4.2], [32.3, 75, 6.8], [31.4, 81, 8.2], [29.6, 85.6, 8.6],
  [26.4, 87.6, 8.5], [23.7, 85.4, 8.2], [22.8, 80, 7.8], [22.7, 71, 7.1], [22.8, 61, 6.2], [23.5, 52, 5.2],
  [25.4, 44.5, 4.1], [26.7, 38, 3.1], [26.8, 33.5, 2.4],
];
export const INLANE_L = { x: 26.8, y: 33.5 }, INLANE_R = { x: 73.2, y: 33.5 };
for (const s of [1, -1]) {
  const fx = (x: number) => (s === 1 ? x : mir(x));
  poly([[fx(31.2), 58.6], [fx(30), 71.5], [fx(35.4), 69.2], [fx(37.7), 58.6]], { style: s === 1 ? 'green' : 'red', surf: METAL, h: 3 });
  post(fx(31.2), 58.4, 0.55, { h: 3 }); post(fx(37.7), 58.4, 0.55, { h: 3 });
  // Doorways for the Private Elevator on the left and the Subway on the right. Every edge slopes, so nothing can rest on them.
  poly([[fx(INNER_L), 102.2], [fx(34.8), 97.4]], { style: s === 1 ? 'gold' : 'blue', surf: METAL });
  poly([[fx(INNER_L), 109.6], [fx(38.4), 102.8]], { style: s === 1 ? 'gold' : 'blue', surf: METAL });
  post(fx(34.8), 97.4, 0.45); post(fx(38.4), 102.8, 0.45);
}
shelf(F.TL, INNER_L); shelf(F.TR, INNER_R);

export const FED = { x: CX, y: 66.9 };
cage(FED.x, FED.y);

// Candlestick drop targets, right side
const bankA = { x: 79.1, y: 41 }, bankDir = { x: -0.16, y: 0.9871 };
export const CANDLES = bank('candle', 5, bankA.x, bankA.y, bankDir.x, bankDir.y, 1.5, 3, 1.3, 1);
solid(CANDLES, { drop: true });
{
  const bx = 0.95 * bankDir.y, by = -0.95 * bankDir.x, L = 15;
  poly([[bankA.x + bx, bankA.y + by], [bankA.x + bankDir.x * L + bx, bankA.y + bankDir.y * L + by], [80, 59.4]], { style: 'red' });
}
// E-P-S stand-up targets, left side
export const EPS: TargetDef[] = [42, 47, 52].map((y, i) => target('eps' + i, 20.75, y, 1, 0, 1.7));
solid(EPS);
// Options desk: two CALLs and two PUTs in the gaps either side of the Fed. They slope, so a ball from above rolls off.
export const CALLS: TargetDef[] = [], PUTS: TargetDef[] = [];
for (let i = 0; i < 2; i++) {
  const x = 43.1 + i * 2.35, y = 64.4 + i * 1.25;
  CALLS.push(target('call' + i, x, y, 0.47, -0.883, 1.28)); PUTS.push(target('put' + i, mir(x), y, -0.47, -0.883, 1.28));
}
solid(CALLS, { drop: true }); solid(PUTS, { drop: true });

/* ---------- Slingshots, inlanes and outlanes ---------- */
export const GUIDE_X = 24.3;
export const SLINGS: { id: string; pts: Pt[] }[] = [];
for (const s of [1, -1]) {
  const fx = (x: number) => (s === 1 ? x : mir(x));
  const e = feed(F.L), cornerY = e.y + (e.x - GUIDE_X) * SLOPE;
  poly([[fx(GUIDE_X), 33.5], [fx(GUIDE_X), cornerY], [fx(e.x), e.y]], { style: 'guide', surf: METAL });
  post(fx(GUIDE_X), 33.5, 0.4);
  const A: Pt = [fx(29.4), 33], B: Pt = [fx(29.4), 25], C: Pt = [fx(37.8), 20.6], id = s === 1 ? 'slingL' : 'slingR';
  SLINGS.push({ id, pts: [A, B, C] });
  seg(...A, ...B, { style: 'hidden', r: 0.35 }); seg(...B, ...C, { style: 'hidden', r: 0.35 });
  seg(...C, ...A, { style: 'hidden', r: 0.35, id, kick: 150, surf: RUBBER });
}
/** Volatility disc: spins the ball while the market is wild. */
export const DISC = { x: CX, y: 78, r: 4.3 };

/* ================= The side streets ================= */
/** Left: the Ticker Drop. Pins, then three slots. */
export const PEGS: Pt[] = [];
for (let r = 0; r < 8; r++) for (const x of r % 2 ? [7.3, 12.7] : [4.6, 10, 15.4]) PEGS.push([x, 118 - r * 6]);
for (const [x, y] of PEGS) post(x, y, 0.42, { h: 2.4, surf: { e: 0.6, mu: 0.05 } });
/** Wedges on both walls, which turn balls back in among the pins. */
for (const y of [102, 90, 78]) for (const [a, b] of [[0, 2.4], [20, 17.6]]) { seg(a, y + 2, b, y, { style: 'blue', surf: METAL, h: 2.4 }); seg(b, y, a, y - 1.2, { style: 'blue', surf: METAL, h: 2.4 }); }
export const SLOT_X = [3.4, 10, 16.6], SLOT_Y = 56;
for (const x of [6.7, 13.3]) { seg(x, 53, x, 62, { style: 'blue', surf: METAL, r: 0.3 }); }
/** Right: Bond Alley. Shelves that zigzag down past C-R-A-S-H. */
export const ALLEY: [Pt, Pt][] = [];
for (let i = 0; i < 5; i++) {
  const y = 125 - i * 12.4, left = i % 2 === 0;
  ALLEY.push(left ? [[80, y], [93.8, y - 6.2]] : [[100, y], [86.2, y - 6.2]]);
}
for (const [a, b] of ALLEY) { seg(...a, ...b, { style: 'violet', surf: METAL }); post(b[0], b[1], 0.35); }
export const ALLEY_EXIT = { x: 90, y: 53 };
poly([[80, 61.5], [87.2, 56], [87.2, 51]], { style: 'violet', surf: METAL }); poly([[100, 61.5], [92.8, 56], [92.8, 51]], { style: 'violet', surf: METAL });

/* ================= Midtown ================= */
for (const f of [F.ML, F.MR]) { const e = feed(f), wx = f.side === 1 ? INNER_L : CORE_R; seg(wx, shelfY(f, wx), e.x, e.y, { style: 'blue', surf: METAL }); }
/** The Golden Bull. Solid brass, and he charges when he has had enough. */
export const BULL = { x: CX, y: 157, r: 3.6 };
post(BULL.x, BULL.y, BULL.r, { id: 'bull', kick: 135, style: 'hidden', surf: { e: 0.5, mu: 0.05 }, h: 6 });
// Side flipper's shelf, which catches balls that come down the left of the Penthouse
const sideY = shelf(F.MS, 0, { style: 'blue' }), under = dir(1, -SLOPE);
/** F-O-M-O hangs on the underside of that shelf. */
export const FOMO: TargetDef[] = bank('fomo', 4, under.dy, sideY - under.dx, under.dx, under.dy, 2.4, 2.9, 1.25, -1);
solid(FOMO);
/** The revolving door, across the way into the Ticker Drop. */
export const DOOR: RotorDef = { id: 'door', floor: STREET, x: 10, y: 143, len: 4.6, blades: 4, ease: 1, drive: 0.6 };
/** The crane's yard: a pocket behind three drop targets. */
export const CRANE = { x: 62.8, y: 163.6 };
const CRANE_TURN = -21, craneDir = { x: Math.sin(21 * D), y: Math.cos(21 * D) };
cage(CRANE.x, CRANE.y, 'gold', CRANE_TURN);
export const CRATES: TargetDef[] = [-1, 0, 1].map(i => target('crate' + (i + 1), CRANE.x - craneDir.x * 4.1 + craneDir.y * i * 1.9, CRANE.y - craneDir.y * 4.1 - craneDir.x * i * 1.9, -craneDir.x, -craneDir.y, 0.9));
solid(CRATES, { drop: true });
// Deflector on the right wall, then the Subway station below it
poly([[100, 186], [90, 180.7]], { style: 'blue', surf: METAL }); post(90, 180.7, 0.4);
const station = mouth(92.5, 142, 0.86, 0.5, 3.9);
poly([[100, 151], [90.3, 145.9]], { style: 'blue', surf: METAL }); poly([[100, 141.2], [94.7, 138.3]], { style: 'blue', surf: METAL });
post(90.3, 145.9, 0.45); post(94.7, 138.3, 0.45);
const corkMouth = mouth(29.5, 149, -0.32, 1), moonMouth = mouth(69.2, 147, 0.14, 1);
chute(corkMouth, 'green', -1); chute(moonMouth, 'red', 1, 9);

/* ================= The Penthouse ================= */
export const LANE_WALLS = [40.5, 45, 49.5, 54, 58.5];
for (const x of LANE_WALLS) seg(x, 234, x, 238, { style: 'gold', r: 0.35, h: 2 });
export const VAULT = { x: 65, y: 225 };
/** Outline of the vault pocket, from its lower lip round the back to its upper lip. */
export const VAULT_WALL: Pt[] = [[65.07, 220.47], [68.26, 224.19], [67.34, 227.74], [63.7, 228.09], [60.51, 224.37]];
poly(VAULT_WALL, { style: 'gold', surf: METAL, h: 3 });
for (const i of [0, 4]) post(VAULT_WALL[i][0], VAULT_WALL[i][1], 0.5, { h: 3 });
poly([[INNER_R, shelfY(F.PR, INNER_R)], [INNER_R, 215], VAULT_WALL[0]], { style: 'gold', surf: WALL });
poly([VAULT_WALL[4], [66.5, 235.3]], { style: 'gold', surf: WALL });
// The back of the vault, seen from the right wing. The service tunnel starts here.
poly([[66.5, 235.3], [72, 227.5]], { style: 'gold', surf: METAL });
const service = mouth(74.7, 221.6, -0.05, -1, 2.4);
poly([[72, 227.5], [72.2, 219.5], [INNER_R, 215]], { style: 'gold', surf: METAL }); poly([[77.4, 224.3], [77.2, 219], [INNER_R, 215]], { style: 'gold', surf: METAL }); post(77.4, 224.4, 0.4);
// An awning over it, so only a ball rolling in from the side finds the way in
poly([[68.6, 232.3], [74.6, 230.4]], { style: 'gold', surf: METAL }); post(74.6, 230.4, 0.4);
// G-O-L-D stand-up targets on the left
const goldA = { x: 32, y: 217 }, goldDir = { x: 0.42, y: 0.9075 };
export const GOLDS = bank('gold', 4, goldA.x, goldA.y, goldDir.x, goldDir.y, 1.9, 3.5, 1.5, -1);
solid(GOLDS);
{
  const bx = -0.9 * goldDir.y, by = 0.9 * goldDir.x, L = 14.4;
  poly([[INNER_L, 212.5], [goldA.x + bx, goldA.y + by], [goldA.x + goldDir.x * L + bx, goldA.y + goldDir.y * L + by], [34.9, 238.2], [INNER_L, 212.5]], { style: 'green' });
}
for (const f of [F.PL, F.PR]) shelf(f, f.side === 1 ? INNER_L : INNER_R, { style: 'gold' });
shelf(F.PS, 0.6, { style: 'green' });
const skyMouth = mouth(17.5, 221, 0.06, 1); chute(skyMouth, 'blue', -1, 10);

/* ---------- Everything that moves the ball ---------- */
export const streetBumpers: BumperDef[] = [
  { floor: STREET, x: 45, y: 106.5, r: 2.6, label: 'BUY', kick: 165, color: 'green' },
  { floor: STREET, x: 55, y: 106.5, r: 2.6, label: 'HODL', kick: 165, color: 'gold' },
  { floor: STREET, x: CX, y: 85.4, r: 2.4, label: 'SELL', kick: 165, color: 'red' },
  { floor: STREET, x: CX, y: 185, r: 2.6, label: 'BID', kick: 150, color: 'blue' },
  { floor: STREET, x: 40, y: 178.5, r: 2.6, label: 'ASK', kick: 150, color: 'green' },
  { floor: STREET, x: 60, y: 178.5, r: 2.6, label: 'FILL', kick: 150, color: 'red' },
  { floor: STREET, x: CX, y: 171.5, r: 2.4, label: 'PUMP', kick: 140, color: 'gold' },
  { floor: STREET, x: 84, y: 163, r: 2.6, label: 'MEME', kick: 150, color: 'gold' },
  { floor: STREET, x: 45.2, y: 228.4, r: 2, label: 'APE', kick: 85, color: 'blue' },
  { floor: STREET, x: 54.6, y: 228.4, r: 2, label: 'YOLO', kick: 85, color: 'green' },
];
export const streetPockets: PocketDef[] = [
  { id: 'fed', floor: STREET, ...FED, kx: 0, ky: -80, spread: 18, hw: 2.3 },
  { id: 'vault', floor: STREET, ...VAULT, kx: -38, ky: -45, spread: 5, hw: 2.1 },
  { id: 'crane', floor: STREET, ...CRANE, kx: -25, ky: -65, spread: 6, hw: 2.4 },
];

/** Points on a spiral or loop. */
const helix = (cx: number, cy: number, r: number, a0: number, turns: number, z0: number, z1: number, n: number): [number, number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (360 * turns * i) / n) * D; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z0 + ((z1 - z0) * i) / n]; });
/** The vertical loop: stands in the y-z plane, drifting sideways so the track clears itself. */
const loop = (x: number, y: number, z: number, r: number, n: number, drift: number): [number, number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + (drift * i) / n, y - Math.sin(a) * r, z + r - Math.cos(a) * r]; });

const subway: [number, number, number][] = [[63.4, 100.2, 0], [67, 102.6, -1.6], [70, 106, -4.6], [71.4, 112, -6], [73, 122, -6], [78, 131, -6], [84, 136.5, -4.6], [88.4, 139.6, -1.8], [92.5, 142, 0]];
export const streetRails: RailDef[] = [
  rail('rampL', 'ramp', 'green', STREET, STREET, mouth(34.5, 60, -0.15, 1), bullPts, [0, -1]),
  rail('rampR', 'ramp', 'red', STREET, STREET, mouth(mir(34.5), 60, 0.15, 1), bullPts.map(([x, y, z]) => [mir(x), y, z]), [0, -1]),
  // Shot by the flipper halfway up on the right, up through the ceiling into Midtown.
  rail('elevator', 'lift', 'gold', STREET, STREET, mouth(36.6, 100.2, -0.83, 0.56, 3),
    [[36.6, 100.2, 0], [33, 102.4, 1.2], [29.8, 105, 3.8], [28.4, 108.2, 6.2], [28.2, 114, 8.4], [28.6, 122, 9.6], [30, 130, 9], [32.6, 136, 6.4], [36, 139.6, 3]], [0.5, -1]),
  // The Express Line: the right loop leaves the ground and rides over Midtown to the Penthouse.
  rail('orbitR', 'ramp', 'red', STREET, STREET, mouth(77.3, 99, 0, 1, 2.6),
    [[77.3, 99, 0], [77.4, 105, 1.8], [78, 113, 6], [81, 122, 9], [86.4, 134, 10], [92, 148, 10], [95, 164, 10], [95.4, 182, 10], [92, 199, 10], [85.6, 210, 9.4], [77, 215.6, 8], [70, 216.6, 5.6], [64.5, 215.4, 3]], [-1, -0.3], { g: 0.6, max: 60 }),
  rail('subN', 'tunnel', 'blue', STREET, STREET, mouth(63.4, 100.2, 0.83, 0.56, 3), subway, [-0.86, -0.5], { min: 60, max: 90, power: 90 }),
  rail('subS', 'tunnel', 'blue', STREET, STREET, station, subway.slice().reverse(), [-0.83, -0.56], { min: 50, max: 90, power: 90 }),
  // The Corkscrew: out over the left wall, twice round, and in over the edge of the Rooftop.
  rail('corkscrew', 'ramp', 'green', STREET, ROOF, corkMouth,
    [[29.5, 149, 0], [28, 153.6, 1.3], [24.6, 160, 4.4], [17, 165, 6.6], [6, 166.4, 8], ...helix(-13, 176, 9, -80, 2.1, 9.4, 25.6, 34).slice(1), [6, 180.4, 26.6], [16, 175, 26], [24.5, 170, 24.4]], [1, -0.5], { g: 0.36, tilt: 0, max: 60, min: 25 }),
  // The Moonshot: a kicker ramp. The ball leaves it in mid-air.
  rail('moonshot', 'ramp', 'red', STREET, STREET, moonMouth, [[69.2, 147, 0], [69.7, 150.6, 0.9], [70.3, 155, 3.4], [70.9, 159.2, 6.4]], [0.14, 1], { fly: true, g: 0.6 }),
  rail('skybridge', 'lift', 'blue', STREET, ROOF, skyMouth,
    [[17.5, 221, 0], [17.9, 225.6, 1.4], [18.9, 231, 6], [22, 236.4, 12], [28, 238, 18], [33.6, 232, 23], [35.4, 220, 26], [35, 206, 26.6], [34, 194, 25.6], [34.4, 186.6, 24.4]], [0.25, -1], { g: 0.36, max: 60, min: 25 }),
  // Down from the Rooftop on the rollercoaster, through the loop, to the right inlane.
  rail('coaster', 'coaster', 'red', ROOF, STREET, mouth(68.5, 168, 0.3, 1),
    [[68.5, 168, 22], [69.9, 172.6, 23.2], [73, 180, 26], [80, 187.4, 28.4], [92, 189, 29], [105, 184, 28.4], [112.6, 174, 25], [114.6, 160, 17], [114.8, 146, 8], [114.6, 134, 4.4],
      ...loop(114.4, 124, 4, 8.6, 20, 4.4), [119, 114, 4.4], [118.6, 100, 6.4], [115.6, 84, 9.4], [109, 71, 11.4], [98, 62, 11.4], [88, 55, 10], [79, 48.6, 7.4], [74.2, 41, 4.4], [73.2, 33.5, 2.4]], [0, -1], { g: 0.8, tilt: 0.4, max: 70 }),
  // Missed on the Rooftop: a chute down to Midtown's left side.
  rail('roofExit', 'plain', 'gold', ROOF, STREET, mouth(CX, 129.6, 0, -1, 6),
    [[CX, 129.6, 22], [49.6, 126.4, 21], [46.6, 124, 19], [41, 124.6, 16], [35.6, 129, 12], [32.6, 134.6, 8], [32.4, 138, 5], [33.4, 139.4, 3]], [0.4, -1], { g: 0.4, max: 45 }),
  // The crane carries the ball up in its own time.
  rail('craneLift', 'plain', 'gold', STREET, ROOF, null, [[62.8, 163.6, 0], [62.8, 163.6, 8], [62.8, 163.6, 20], [63.6, 163, 31], [68, 160, 32], [71.6, 157, 30], [72, 156.4, 25]], [-0.6, -1], { power: 34, max: 24, min: 10 }),
  rail('service', 'tunnel', 'violet', STREET, ROOF, service, [[74.7, 221.6, 0], [74.4, 218.6, -1.6], [72, 214, -5], [64, 206, -6], [50, 201, -5], [36, 197, 2], [24, 192, 12], [21, 187, 22], [24.6, 183.6, 26], [30, 182, 24.4]], [1, -0.7], { power: 85, max: 30, min: 20 }),
  // The three slots under the pins. The middle one goes all the way down.
  rail('slot0', 'tunnel', 'blue', STREET, STREET, mouth(SLOT_X[0], SLOT_Y, 0, -1, 3.3), [[3.4, 56, 0], [3.6, 51, -1], [6, 44, -4], [13, 38, -5], [20, 38, -4], [25, 37.6, -0.6], [26.8, 35.6, 1.4], [26.8, 33.5, 1.4]], [0, -1], { power: 75, max: 40 }),
  rail('slot1', 'tunnel', 'violet', STREET, POOL, mouth(SLOT_X[1], SLOT_Y, 0, -1, 3.3), [[10, 56, 0], [10, 50, -2], [11, 45, -8], [16, 46, -16], [22, 54, -20], [25.4, 64, -21], [27.6, 74, -21], [30, 80, -21.5]], [0.6, -1], { power: 80, max: 30 }),
  rail('slot2', 'tunnel', 'blue', STREET, STREET, mouth(SLOT_X[2], SLOT_Y, 0, -1, 3.3), [[16.6, 56, 0], [16.8, 51, -1], [18, 44, -4], [21, 39.6, -4], [25, 37.6, -0.6], [26.8, 35.6, 1.4], [26.8, 33.5, 1.4]], [0, -1], { power: 75, max: 40 }),
  rail('alley', 'tunnel', 'violet', STREET, STREET, mouth(ALLEY_EXIT.x, ALLEY_EXIT.y, 0, -1, 2.9), [[90, 53, 0], [89.6, 49, -1], [86, 42.6, -4], [80, 39, -4], [75, 37.6, -0.6], [73.2, 35.6, 1.4], [73.2, 33.5, 1.4]], [0, -1], { power: 75, max: 40 }),
  // The trapdoor under the Fed. Only the rules open it.
  rail('sink', 'tunnel', 'violet', STREET, POOL, null, [[50, 66.9, 0], [50, 68, -4], [47, 72, -12], [41, 78, -19], [37, 84, -21.5]], [-0.3, -1], { power: 70, max: 30 }),
];

/* ---------- Sensors ---------- */
export const TOP_LANES = [42.75, 47.25, 51.75, 56.25];
/** C-R-A-S-H: one rollover on each shelf of Bond Alley. */
export const CRASH: Pt[] = ALLEY.map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1.7]);
export const SPINNER = { x: 22.7, y: 72 };
export const streetSensors: SensorDef[] = [
  ...TOP_LANES.map((x, i) => sensor('lane' + i, x, 236, 1.9)),
  { ...sensor('spinner', SPINNER.x, SPINNER.y, 2.6), hh: 0.6 },
  sensor('orbitL', 22.7, 84, 2.6, 1),
  sensor('inlaneL', 26.8, 28, 2.1, -1), sensor('inlaneR', mir(26.8), 28, 2.1, -1),
  sensor('outlaneL', 22.1, 24, 2.1, -1), sensor('outlaneR', mir(22.1), 24, 2.1, -1),
  sensor('launched', 102, 195, 2, 1),
  sensor('fell', CX, 114, 4, -1), sensor('fellPent', CX, 196.4, 4, -1),
  ...CRASH.map(([x, y], i) => sensor('crash' + i, x, y, 1.6, 0, 1.8)),
  sensor('drop', 10, 127, 9.6, -1), sensor('alleyIn', 90, 128, 9.6, -1),
];

/* ---------- Bosses that fight at street level ---------- */
export const PIT = { x: 48.5, y: 219, r: 5.2, sway: 6.5 };
post(PIT.x, PIT.y, 3.6, { id: 'bossPit', style: 'hidden', off: true, kick: 150, surf: { e: 0.5, mu: 0.05 }, moves: true, h: 9 });
export const SHIELDS: TargetDef[] = [-4.7, 0, 4.7].map((dx, i) => target('shield' + i, PIT.x + dx * 1.35, 211.4 + Math.abs(dx) * 0.42, Math.sign(dx) * 0.4, -1, 2.3));
solid(SHIELDS, { drop: true, off: true });

/* ---------- Lights ---------- */
export const STAGES = 20;
export const streetLights: InsertDef[] = [
  light('orbitL', 23.6, 61, 'arrow', LG), light('rampL', 34.9, 55, 'arrow', LG, { rot: 8 }), light('fed', CX, 59.4, 'arrow', LA),
  light('rampR', mir(34.9), 55, 'arrow', LR, { rot: -8 }), light('orbitR', 75.2, 62, 'arrow', LR, { rot: -10 }),
  light('elevator', 41.4, 96.4, 'arrow', LA, { rot: 56 }), light('subway', mir(41.4), 96.4, 'arrow', LB, { rot: -56 }),
  light('corkscrew', 31, 143.6, 'arrow', LG, { rot: 18 }), light('bull', CX, 149.4, 'arrow', LA), light('moonshot', 68.4, 141.4, 'arrow', LR, { rot: -8 }),
  light('crane', 58.2, 151.6, 'arrow', LA, { rot: -21 }), light('station', 86.6, 138.6, 'arrow', LB, { rot: -60 }),
  light('skybridge', 17, 215.4, 'arrow', LB, { rot: -3 }), light('vault', 61, 220.2, 'arrow', LA, { rot: -40 }),
  ...TOP_LANES.map((x, i) => light('lane' + i, x, 236, 'dot', LA, { size: 1.1 })),
  ...EPS.map((t, i) => light('eps' + i, 23.4, t.y, 'dot', LG, { size: 0.95 })),
  ...CANDLES.map((t, i) => light('candle' + i, t.x - 2.6, t.y - 0.3, 'bar', LG)),
  ...GOLDS.map((t, i) => light('gold' + i, t.x + t.nx * 2.6, t.y + t.ny * 2.6, 'dot', LA, { size: 0.95 })),
  ...CALLS.map((t, i) => light('call' + i, t.x + 0.9, t.y - 2.6, 'dot', LB, { size: 0.7 })),
  ...PUTS.map((t, i) => light('put' + i, t.x - 0.9, t.y - 2.6, 'dot', LB, { size: 0.7 })),
  ...CRATES.map((t, i) => light('crate' + i, t.x - 1.5, t.y - 1.8, 'dot', LA, { size: 0.7 })),
  ...FOMO.map((t, i) => light('fomo' + i, t.x + t.nx * 2.4, t.y + t.ny * 2.4, 'dot', LB, { size: 0.9 })),
  ...CRASH.map(([x, y], i) => light('crash' + i, x, y - 0.1, 'dot', LR, { size: 1 })),
  ...SLOT_X.map((x, i) => light('slot' + i, x, 59, 'dot', i === 1 ? LR : LB, { size: 1.2 })),
  light('bailL', 22.1, 30, 'dot', LA, { size: 1 }), light('bailR', mir(22.1), 30, 'dot', LA, { size: 1 }),
  light('save', CX, 9.5, 'dot', LA, { size: 1.5 }), light('squeeze', CX, 54, 'dot', LR, { size: 1.2 }),
  ...[0, 1, 2].map(i => light('lock' + i, 58.6 - i * 1.5, 216.6 - i * 1.9, 'dot', LA, { size: 0.8 })),
  ...[2, 3, 5, 10].map((m, i) => light('lev' + i, 44 + i * 4, 23.5, 'dot', LW, { size: 1.35, label: m + 'x' })),
  // Career ring. Boss stages are red.
  ...Array.from({ length: STAGES }, (_, i) => {
    const a = (222 - i * (264 / (STAGES - 1))) * D, boss = i % 4 === 3;
    return light('rank' + i, CX + Math.cos(a) * 10.6, 39 + Math.sin(a) * 9.4, 'dot', boss ? LR : LG, { size: boss ? 1.15 : 0.85 });
  }),
];
