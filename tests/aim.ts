import { World } from '../src/physics/world';
import { FLIPPERS } from '../src/table/layout';
const SKIP = /wall|flipperHit|entered|spin|railDrop|inlane|fell|sounding|takeoff|land|blade|made/;
/** Rolls a ball down a flipper, flips at many different moments, and counts the first thing each shot reaches. */
export function shotMap(id: string, full = false, prepare: (w: World) => void = () => {}): { n: number; hits: Map<string, number>; speed: number } {
  const i = FLIPPERS.findIndex(f => f.id === id), f = FLIPPERS[i], hits = new Map<string, number>(); let n = 0, speed = 0;
  for (const v0 of [15, 40, 70]) for (let d = 0; d < 700; d += 4) {
    const w = new World(d + 1); prepare(w); const ang = -f.rest, back = f.rest < -1 ? 0.6 : 4;
    const b = w.addBall(f.x - f.side * back + f.side * 1.2, f.y + 3.2 + back * 0.53, f.side * v0 * Math.cos(ang), -v0 * Math.sin(ang), f.floor); b.entered = true;
    for (let k = 0; k < d; k++) w.step();
    if (b.floor !== f.floor || Math.hypot(b.x - f.x, b.y - f.y) > f.len + 2.5) break;
    w.events.length = 0; w.flippers[i].pressed = true;
    let hit = ''; const seen = new Set<string>();
    for (let k = 0; k < 2200 && (full || !hit); k++) { w.step(); if (k === 60) speed = Math.max(speed, b.speed); if (k === 200) w.flippers[i].pressed = false; for (const e of w.events) if (!SKIP.test(e.id)) { if (!full) { hit = e.id; break; } if (!seen.has(e.id)) { seen.add(e.id); hits.set(e.id, (hits.get(e.id) ?? 0) + 1); } } w.events.length = 0; }
    if (!full) hits.set(hit || '-', (hits.get(hit || '-') ?? 0) + 1); n++;
  }
  return { n, hits, speed };
}
