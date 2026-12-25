// Sends balls onto every track at a range of speeds and says where they come out.
import { World } from '../src/physics/world';
import { FLOOR_Z, RAILS, ZONE_NAMES } from '../src/table/layout';
for (const d of RAILS) {
  let min = 0, back = 0, stuck = 0; const lands: Record<string, number> = {}; let slowest = 0;
  for (let v = 20; v <= 480; v += 20) {
    const w = new World(v), b = w.addBall(0, 0, 0, 0, d.from); b.entered = true;
    const m = d.mouth ?? { x: d.pts[0][0], y: d.pts[0][1], dx: 0, dy: 1 };
    b.x = m.x - m.dx * 0.2; b.y = m.y - m.dy * 0.2; b.vx = m.dx * v; b.vy = m.dy * v; b.z = FLOOR_Z[d.from];
    if (!d.mouth) w.sendBall(b.id, d.id);
    let on = false, i = 0; for (; i < 12000; i++) { w.step(); if (b.mode === 'rail') on = true; else if (on && !b.air) break; }
    const made = w.events.some(e => e.id === d.id);
    if (i >= 12000) stuck++; else if (!made) back++; else { if (!min) min = v; slowest = Math.max(slowest, i / 1000); const k = `${ZONE_NAMES[b.zone]} ${b.x.toFixed(0)},${b.y.toFixed(0)}`; lands[k] = (lands[k] ?? 0) + 1; }
  }
  console.log(d.id.padEnd(10), 'needs', min, 'back', back, 'stuck', stuck, 'longest', slowest.toFixed(1), Object.entries(lands).slice(0, 6).map(([k, v]) => k + 'x' + v).join(' | '));
}
