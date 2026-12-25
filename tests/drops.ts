import { World } from '../src/physics/world';
import { ARCH, BALL_R, shapes, SLINGS } from '../src/table/layout';

const inside = (p: number[][], x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const near = (floor: number, x: number, y: number) => shapes.some(s => {
  if (s.floor !== floor || s.kind === 'arc' || s.oneWay) return false;
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, t = s.kind === 'circle' ? 0 : Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - s.x1 - dx * t, y - s.y1 - dy * t) < s.r + BALL_R;
});
/** Spaces walled off from play: outside the walls, and inside solid scenery. */
const SOLID: Record<number, number[][][]> = {
  0: [...SLINGS.map(s => s.pts), [[76, 40], [79, 40], [76, 57], [80, 60], [81, 40]], [[24, 212], [33, 216], [39, 232], [34.9, 240], [24, 213]], [[74.6, 212], [74.6, 215], [65, 220.4], [68, 224], [67.3, 228], [63.7, 228], [60.5, 224.4], [66.5, 235.3], [68.6, 232.5], [72, 227.5], [72.2, 219.5], [74.6, 215]],
    [[80, 65.7], [80, 61.5], [87.2, 56], [87.2, 51], [80, 40]], [[100, 61.5], [92.8, 56], [92.8, 51], [100, 40]], [[91, 139], [100, 142.4], [100, 149.8], [91, 145]], [[72.3, 219], [74.6, 215], [77.2, 219], [77.3, 227.6], [70, 230.5], [72, 227]]],
  1: [], 2: [],
};
const open = (f: number, x: number, y: number): boolean => {
  if (near(f, x, y) || SOLID[f].some(p => inside(p, x, y))) return false;
  if (f === 1) return x > 21.5 && x < 78.5 && y > 130 + Math.max(0, Math.abs(x - 50) - 6) * 0.55 + 5 && y < 191.5 && Math.abs(x - 50) + (y - 184) < 28;
  if (f === 2) return x > 19.5 && x < 80.5 && y > 17 + Math.max(0, Math.abs(x - 50) - 6) * 0.55 + 4 && y < 91.5 && Math.abs(x - 50) + (y - 84) < 30;
  if (y > ARCH.y && Math.hypot(x - ARCH.x, y - ARCH.y) > ARCH.r - BALL_R - 0.3) return false;
  if ((x < 20 || x > 80) && y < 57) return false;
  return x > 1.6 && x < 98.4 && y > 24;
};
/** Drops balls on a grid over every floor and lets them fall with nobody at the flippers. */
export function sweep(part: number, parts: number, step = 2.3): { n: number; stuck: { from: string; at: string }[]; longest: number; from: string } {
  let n = 0, k = 0, longest = 0, from = ''; const stuck: { from: string; at: string }[] = [];
  for (const f of [0, 1, 2]) for (let x = 1.7; x < 100; x += step) for (let y = 14; y < 249; y += step * 1.35) {
    if (!open(f, x, y) || k++ % parts !== part) continue;
    const w = new World(n + 1), b = w.addBall(x, y, 0, 0, f); b.entered = true; n++;
    let i = 0, at = '';
    for (; i < 60_000 && w.balls.length && !at; i++) {
      w.step(); w.events.length = 0;
      if (b.mode === 'held' && b.heldFor > 0.3) w.releaseHeld();
      if (w.rescues.nudged || w.rescues.relaunched || w.rescues.escaped) at = `${f}:${Math.round(b.x)},${Math.round(b.y)}`;
      if (b.inLane) break;
    }
    if (i >= 60_000) at = `slow ${f}:${Math.round(b.x)},${Math.round(b.y)}`;
    if (at) stuck.push({ from: `${f}:${x.toFixed(1)},${y.toFixed(1)}`, at });
    else if (i / 1000 > longest) { longest = i / 1000; from = `${f}:${x.toFixed(1)},${y.toFixed(1)}`; }
  }
  return { n, stuck, longest, from };
}
