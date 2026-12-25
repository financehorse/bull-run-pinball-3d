/**
 * Building blocks for the table. Units are centimetres. x runs left to right, y runs from
 * the player (0) to the back of the table (250), z is height above street level.
 */
export const BALL_R = 1.3;
export const TABLE_W = 104;
export const TABLE_L = 250;
/** Centre line of every floor (the plunger lane sits to the right of the street). */
export const CX = 50;
/** Inner wall of the plunger lane. */
export const LANE_WALL = 100;
export const LANE_X = 102;
export const PLUNGER_Y = 6;
export const ARCH = { x: 52, y: 198, r: 52 };
export const WALL_H = 2.6;

/* ---------- Floors and districts ---------- */
export const STREET = 0, ROOF = 1, POOL = 2;
export type Floor = 0 | 1 | 2;
/** Height of each floor above the street. */
export const FLOOR_Z = [0, 22, -24];
/** The five places a ball can be. */
export const TRADING = 0, MIDTOWN = 1, PENTHOUSE = 2, ROOFTOP = 3, DARKPOOL = 4;
export type Zone = 0 | 1 | 2 | 3 | 4;
export const ZONE_NAMES = ['Trading Floor', 'Midtown', 'Penthouse', 'Rooftop', 'Dark Pool'];
/** Edges of the core streets. Outside them run the two side streets. */
export const CORE_L = 20, CORE_R = 80;
/** Where Midtown and the Penthouse begin. The side streets belong to the Trading Floor below y 131. */
export const MID_Y = 113, PENT_Y = 197;
export function zoneAt(floor: number, x: number, y: number): Zone {
  if (floor === ROOF) return ROOFTOP;
  if (floor === POOL) return DARKPOOL;
  if (y >= PENT_Y) return PENTHOUSE;
  return y >= (x < CORE_L || x > CORE_R ? 131 : MID_Y) ? MIDTOWN : TRADING;
}

export type Style = 'outer' | 'guide' | 'green' | 'red' | 'gold' | 'blue' | 'violet' | 'rubber' | 'hidden';
export interface Surface { e: number; mu: number }
export const METAL: Surface = { e: 0.22, mu: 0.02 };
export const WALL: Surface = { e: 0.42, mu: 0.05 };
export const RUBBER: Surface = { e: 0.72, mu: 0.12 };
export const TARGET: Surface = { e: 0.45, mu: 0.08 };

export interface ShapeDef {
  kind: 'seg' | 'arc' | 'circle';
  floor: number;
  x1: number; y1: number; x2: number; y2: number;
  /** Half thickness for seg/arc, radius for circle. */
  r: number;
  /** Arc radius and angle range (radians, a0 < a1). x1,y1 is the arc centre. */
  R: number; a0: number; a1: number;
  surf: Surface;
  style: Style;
  id: string;
  /** Speed the ball is kicked away at when it hits hard enough. */
  kick: number;
  /** Drop target: disappears when hit, until the rules raise it again. */
  drop: boolean;
  /** Not solid until the rules switch it on. */
  off: boolean;
  /** If set, only blocks balls moving against this normal. */
  oneWay: [number, number] | null;
  /** Height. A ball flying higher than this passes over. */
  h: number;
  /** Can be moved by the rules, such as a boss. */
  moves: boolean;
}

export const shapes: ShapeDef[] = [];
let floor: number = STREET;
/** Everything built after this call belongs to the given floor. */
export const onFloor = (f: number) => { floor = f; };
const base = (o: Partial<ShapeDef>): ShapeDef => ({
  kind: 'seg', floor, x1: 0, y1: 0, x2: 0, y2: 0, r: 0.25, R: 0, a0: 0, a1: 0,
  surf: WALL, style: 'guide', id: '', kick: 0, drop: false, off: false, oneWay: null, h: WALL_H, moves: false, ...o,
});
export type Opt = Partial<ShapeDef>;
export type Pt = [number, number];
export const seg = (x1: number, y1: number, x2: number, y2: number, o: Opt = {}) => { shapes.push(base({ kind: 'seg', x1, y1, x2, y2, ...o })); };
export const poly = (pts: Pt[], o: Opt = {}) => { for (let i = 0; i + 1 < pts.length; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o); };
export const D = Math.PI / 180;
export const arc = (cx: number, cy: number, R: number, d0: number, d1: number, o: Opt = {}) => { shapes.push(base({ kind: 'arc', x1: cx, y1: cy, R, a0: d0 * D, a1: d1 * D, ...o })); };
export const post = (x: number, y: number, r: number, o: Opt = {}) => { shapes.push(base({ kind: 'circle', x1: x, y1: y, r, surf: RUBBER, style: 'rubber', ...o })); };
export const mir = (x: number) => 2 * CX - x;
export const dir = (x: number, y: number) => { const l = Math.hypot(x, y); return { dx: x / l, dy: y / l }; };

/* ---------- Flippers ---------- */
export interface FlipperDef {
  id: string; floor: number; x: number; y: number; side: 1 | -1;
  len: number; r1: number; r2: number; rest: number; up: number; maxUp: number;
}
export const REST = 28, SLOPE = Math.tan(REST * D);
export const flip = (id: string, x: number, y: number, side: 1 | -1, len: number, r1: number, r2: number, maxUp: number, rest = -REST, up = 30): FlipperDef =>
  ({ id, floor, x, y, side, len, r1, r2, rest: rest * D, up: up * D, maxUp });
/** Where a guide must end so that a ball rolls smoothly from it onto a flipper. */
export const feed = (f: FlipperDef) => {
  const nx = Math.sin(REST * D), ny = Math.cos(REST * D);
  return { x: f.x + f.side * (nx * (f.r1 - 0.25) - ny * 0.9), y: f.y + ny * (f.r1 - 0.25) + nx * 0.9 };
};
/** The sloping floor from a wall down to a flipper. Returns its height at the wall. */
export const shelf = (f: FlipperDef, wallX: number, o: Opt = {}): number => {
  const e = feed(f), y = e.y + Math.abs(e.x - wallX) * SLOPE;
  seg(wallX, y, e.x, e.y, { surf: METAL, ...o });
  return y;
};

/* ---------- Tracks and tunnels ---------- */
export interface RailDef {
  id: string;
  look: 'ramp' | 'lift' | 'tunnel' | 'coaster' | 'plain';
  color: 'green' | 'red' | 'gold' | 'blue' | 'violet';
  /** Entrance on the starting floor. Without one, only the rules can put a ball on it. */
  mouth: { x: number; y: number; dx: number; dy: number; hw: number } | null;
  from: number; to: number;
  /** Heights here are measured from the street, not from the floor. */
  pts: [number, number, number][];
  /** Direction and speed limits on the way out. */
  out: { dx: number; dy: number; min: number; max: number };
  /** Share of gravity felt on slopes. Tall climbs are eased so a good shot can make them. */
  g: number;
  /** Share of the table's own slope felt. Spirals and loops need little, or a ball would settle in the dips. */
  tilt: number;
  /** Driven along at this speed instead of rolling. */
  power: number;
  /** The ball leaves flying, keeping its full speed and climb. */
  fly: boolean;
}
export const rail = (id: string, look: RailDef['look'], color: RailDef['color'], from: number, to: number, mouth: RailDef['mouth'],
  pts: [number, number, number][], out: Pt, o: Partial<RailDef> & { max?: number; min?: number } = {}): RailDef => {
  const { max = 70, min = 0, ...rest } = o;
  return { id, look, color, mouth, from, to, pts, out: { ...dir(out[0], out[1]), min, max }, g: 1, tilt: 1, power: 0, fly: false, ...rest };
};
export const mouth = (x: number, y: number, dx: number, dy: number, hw = 2.7) => ({ x, y, ...dir(dx, dy), hw });
/** Two walls and a sloping back round the entrance of a ramp. lean says which way a ball rolls off the back. */
export const chute = (m: { x: number; y: number; dx: number; dy: number }, style: Style, lean: 1 | -1, depth = 11) => {
  const nx = m.dy, ny = -m.dx, hw = 3.25, at = (a: number, b: number): Pt => [m.x + m.dx * a + nx * b, m.y + m.dy * a + ny * b];
  poly([at(-1.4, -hw), at(depth - (lean < 0 ? 2.6 : 0), -hw * 1.1), at(depth - (lean > 0 ? 2.6 : 0), hw * 1.1), at(-1.4, hw)], { style, surf: METAL, h: 3 });
  for (const s of [-hw, hw]) { const p = at(-1.6, s); post(p[0], p[1], 0.55, { h: 3 }); }
};

/* ---------- Pockets ---------- */
export interface PocketDef { id: string; floor: number; x: number; y: number; kx: number; ky: number; spread: number; hw: number }
/** A hole with a three-sided house round it. Open toward the player, or turned by some degrees. */
export const cage = (x: number, y: number, style: Style = 'gold', turn = 0) => {
  const c = Math.cos(turn * D), s = Math.sin(turn * D), at = (a: number, b: number): Pt => [x + a * c - b * s, y + a * s + b * c];
  poly([at(-3, -3.4), at(-3, 2), at(0.25, 4.6), at(3, 2), at(3, -3.4)], { style, surf: METAL, h: 3 });
  for (const a of [-3, 3]) { const p = at(a, -3.6); post(p[0], p[1], 0.5, { h: 3 }); }
};

/* ---------- Targets ---------- */
export interface TargetDef { id: string; floor: number; x: number; y: number; nx: number; ny: number; hw: number }
export const target = (id: string, x: number, y: number, nx: number, ny: number, hw: number): TargetDef => { const n = dir(nx, ny); return { id, floor, x, y, nx: n.dx, ny: n.dy, hw }; };
export const bank = (id: string, n: number, ax: number, ay: number, dx: number, dy: number, t0: number, pitch: number, hw: number, side: 1 | -1): TargetDef[] =>
  Array.from({ length: n }, (_, i) => target(id + i, ax + dx * (t0 + i * pitch), ay + dy * (t0 + i * pitch), -dy * side, dx * side, hw));
export const solid = (ts: TargetDef[], o: Opt = {}) => {
  for (const t of ts) seg(t.x - t.ny * t.hw, t.y + t.nx * t.hw, t.x + t.ny * t.hw, t.y - t.nx * t.hw, { id: t.id, style: 'hidden', surf: TARGET, r: 0.3, ...o });
};

/* ---------- Bumpers, sensors, rotors, lights ---------- */
export interface BumperDef { floor: number; x: number; y: number; r: number; label: string; kick: number; color: 'green' | 'gold' | 'red' | 'blue' }
export interface SensorDef { id: string; floor: number; x: number; y: number; hw: number; hh: number; dir: -1 | 0 | 1 }
export const sensor = (id: string, x: number, y: number, hw: number, d: -1 | 0 | 1 = 0, hh = 0.8): SensorDef => ({ id, floor, x, y, hw, hh, dir: d });
/** Free-turning blades the ball can push round, such as the revolving door. */
export interface RotorDef { id: string; floor: number; x: number; y: number; len: number; blades: number; /** How easily it turns. */ ease: number; /** Speed it keeps turning at by itself, in radians a second, so nothing can come to rest on it. */ drive: number }
export interface InsertDef { id: string; floor: number; x: number; y: number; shape: 'dot' | 'arrow' | 'bar'; color: string; label?: string; rot?: number; size?: number }
export const light = (id: string, x: number, y: number, shape: InsertDef['shape'], color: string, o: Partial<InsertDef> = {}): InsertDef => ({ id, floor, x, y, shape, color, ...o });
export const LG = '#19e08f', LR = '#ff4256', LA = '#ffbe3d', LW = '#dfeee6', LB = '#58b8ff', LV = '#b48bff';
