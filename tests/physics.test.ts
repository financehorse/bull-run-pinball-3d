import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World, launchSpeed } from '../src/physics/world';
import { BALL_R, DARKPOOL, DISC, FLIPPERS, FLOOR_Z, idNumber, MIDTOWN, PENTHOUSE, PLUNGER_Y, POOL, RAILS, ROOF, ROOFTOP, STREET, TABLE_L, TABLE_W, TRADING, zoneAt } from '../src/table/layout';

const run = (w: World, s: number) => { for (let i = 0; i < s * 1000; i++) w.step(); };

test('a ball at top speed never passes through any wall, on any floor, from any angle', () => {
  const from: [number, number, number][] = [[50, 34, STREET], [50, 110, STREET], [50, 145, STREET], [48, 208, STREET], [12, 140, STREET], [90, 125, STREET], [50, 155, ROOF], [50, 42, POOL]];
  for (let i = 0; i < 2000; i++) {
    const [x, y, f] = from[i % from.length], w = new World(i), a = i * 2.39996, b = w.addBall(x + (i % 7) - 3, y + (i % 5) - 2, Math.cos(a) * 520, Math.sin(a) * 520, f);
    for (let k = 0; k < 500 && w.balls.length; k++) {
      w.step();
      if (b.mode === 'free' && w.balls.length) assert.ok(b.x > BALL_R - 0.4 && b.x < TABLE_W - BALL_R + 0.4 && b.y < TABLE_L - BALL_R + 0.4, `escaped at ${b.x},${b.y}`);
    }
    assert.equal(w.rescues.escaped, 0);
  }
});
test('the ball rests still on the plunger and launches by power', () => {
  const w = new World(1), b = w.addBallAtPlunger(); run(w, 2);
  assert.ok(Math.abs(b.y - (PLUNGER_Y + BALL_R)) < 0.1 && b.speed < 1);
  assert.ok(launchSpeed(1) > launchSpeed(0.5) && launchSpeed(0.5) > launchSpeed(0));
  w.launch(1); run(w, 2); assert.ok(b.x < 100, 'full power reaches the playfield');
});
test('a weak plunge rolls back so it can be tried again', () => {
  const w = new World(1); w.addBallAtPlunger(); run(w, 0.3); w.launch(0); run(w, 8);
  assert.ok(w.ballOnPlunger());
});
test('the skill-shot power range reaches all four lanes', () => {
  const seen = new Set<string>();
  for (let p = 0.1; p <= 1; p += 0.02) { const w = new World(3); w.addBallAtPlunger(); run(w, 0.3); w.launch(p); for (let i = 0; i < 5000; i++) { w.step(); const h = w.events.find(e => /^lane/.test(e.id)); if (h) { seen.add(h.id); break; } w.events.length = 0; } }
  assert.equal(seen.size, 4, [...seen].join());
});
test('a flipper throws the ball, and a held flipper cradles it without a rescue', () => {
  const f = FLIPPERS[0], w = new World(1), b = w.addBall(f.x + 6, 16); run(w, 0.02); w.flippers[0].pressed = true; let top = 0; for (let i = 0; i < 300; i++) { w.step(); top = Math.max(top, b.speed); }
  assert.ok(top > 200 && top < 520, `speed ${top}`);
  const c = new World(1); c.flippers[0].pressed = true; run(c, 0.1); c.addBall(f.x + 1, f.y + 5); run(c, 15);
  assert.equal(c.balls.length, 1); assert.ok(c.balls[0].speed < 2); assert.equal(c.rescues.nudged + c.rescues.relaunched, 0);
});
test('left and right flippers are exact mirrors on every floor', () => {
  for (const l of [0, 2, 4, 7, 10, 12]) {
    const f = FLIPPERS[l], g = FLIPPERS[l + 1]; assert.equal(f.x + g.x, 100); assert.equal(f.len, g.len);
    const v = [0, 1].map(i => { const w = new World(1); w.addBall(i ? g.x - 4 : f.x + 4, f.y + 1.5, 0, 0, f.floor); w.flippers[l + i].pressed = true; run(w, 0.05); return w.balls[0]; });
    assert.ok(v[0].speed > 40 && Math.abs(v[0].x - (100 - v[1].x)) < 1e-6 && Math.abs(v[0].vy - v[1].vy) < 1e-6, f.id);
  }
});
test('two balls on different floors never touch', () => {
  const w = new World(1), a = w.addBall(50, 60, 0, 0, POOL), b = w.addBall(50, 60.5, 0, 0, STREET); w.step(); assert.ok(!w.events.some(e => e.id === 'ballHit')); assert.ok(b.z - a.z > 20);
  assert.deepEqual([zoneAt(STREET, 50, 40), zoneAt(STREET, 50, 150), zoneAt(STREET, 50, 220), zoneAt(ROOF, 50, 150), zoneAt(POOL, 50, 40), zoneAt(STREET, 10, 120)], [TRADING, MIDTOWN, PENTHOUSE, ROOFTOP, DARKPOOL, TRADING]);
});
test('a ball lost on the Rooftop falls to Midtown, and one lost in the Dark Pool comes back up', () => {
  const w = new World(1), b = w.addBall(50, 131, 0, -40, ROOF); let fell = false; for (let i = 0; i < 6000 && !(b.floor === STREET && b.mode === 'free' && !b.air); i++) { w.step(); if (b.z < FLOOR_Z[ROOF] - 3) fell = true; } assert.ok(fell && b.floor === STREET); assert.equal(zoneAt(b.floor, b.x, b.y), MIDTOWN);
  const p = new World(1), c = p.addBall(50, 14, 0, -40, POOL); for (let i = 0; i < 9000 && !(c.floor === STREET && c.mode === 'free'); i++) p.step(); assert.equal(c.floor, STREET); assert.ok(p.balls.length === 1);
});
test('every ramp, track and tunnel delivers to the floor it should, and slow balls roll back out', () => {
  const Z: Record<string, number[]> = { rampL: [TRADING], rampR: [TRADING], elevator: [MIDTOWN], corkscrew: [ROOFTOP, MIDTOWN], moonshot: [PENTHOUSE, MIDTOWN], skybridge: [ROOFTOP], coaster: [TRADING, MIDTOWN], hatch: [MIDTOWN, TRADING], sink: [DARKPOOL], tube: [TRADING] };
  for (const d of RAILS) {
    let through = 0, back = 0;
    for (let v = 40; v <= 480; v += 40) {
      const w = new World(v), b = w.addBall(0, 0, 0, 0, d.from); b.entered = true; const m = d.mouth ?? { x: d.pts[0][0], y: d.pts[0][1], dx: 0, dy: 1 };
      b.x = m.x - m.dx * 0.2; b.y = m.y - m.dy * 0.2; b.vx = m.dx * v; b.vy = m.dy * v; b.z = FLOOR_Z[d.from]; if (!d.mouth) w.sendBall(b.id, d.id);
      let on = false, i = 0; for (; i < 12_000; i++) { w.step(); if (b.mode === 'rail') on = true; else if (on && !b.air) break; }
      assert.ok(i < 12_000, `${d.id} at ${v}: never came out`);
      if (w.events.some(e => e.id === d.id)) { through++; if (v >= 240) { assert.equal(b.floor, d.to, `${d.id} at ${v}`); if (Z[d.id]) assert.ok(Z[d.id].includes(b.zone), `${d.id} came out in ${b.zone}`); } } else back++;
    }
    assert.ok(through > 0, d.id + ' can be finished'); if (['rampL', 'rampR', 'elevator', 'corkscrew', 'moonshot', 'skybridge', 'coaster'].includes(d.id)) assert.ok(back > 0, d.id + ' lets slow balls roll back');
  }
});
test('two balls can share a ramp', () => {
  const m = RAILS.find(r => r.id === 'rampL')!.mouth!, t = new World(1); for (const v of [250, 300]) { t.addBall(m.x - m.dx, m.y - m.dy, m.dx * v, m.dy * v); run(t, 0.05); } run(t, 3);
  for (const q of t.balls) assert.ok(Number.isFinite(q.x + q.y + q.z));
});
test('a ball that goes bad is put back on the plunger', () => {
  const w = new World(1), b = w.addBall(50, 60); b.vx = NaN; w.step(); w.step();
  assert.ok(w.ballOnPlunger()); assert.equal(w.rescues.escaped, 1);
});
test('the same seed always replays the same game', () => {
  const go = () => { const w = new World(9); w.addBall(51, 160, 30, 0); w.addBall(48, 170, 10, 0, ROOF); run(w, 5); return JSON.stringify(w.balls.map(b => [b.x, b.y, b.z, b.vx])) + w.events.length; };
  assert.equal(go(), go());
});
test('the volatility disc only turns the ball when it is switched on', () => {
  const go = (t: number) => { const w = new World(1); w.disc.target = w.disc.omega = t; w.addBall(DISC.x + 2, DISC.y + 1); run(w, 0.12); return w.balls[0]; };
  assert.equal(go(0).vx, 0); assert.ok(Math.abs(go(15).vx) > 2); assert.ok(Math.sign(go(15).vx) !== Math.sign(go(-19).vx));
});
test('ids above nine keep their whole number', () => { assert.equal(idNumber('bumper13'), 13); assert.equal(idNumber('eps2'), 2); });
