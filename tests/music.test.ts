import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allKeys, BPM, CHORDS, chordTone, Conductor, cool, FULL, HEAT, hits, rootOf, sceneFor, type Scene, type Step } from '../src/audio/music';
import { Game } from '../src/rules/game';
import { POOL, ROOF } from '../src/table/layout';

const calm = (level: Scene['level'], bpm = BPM.calm): Scene => ({ section: 'calm', level, bpm, cut: 9000 });
const boss = (level = 2): Scene => ({ section: 'boss', level, bpm: BPM.boss, cut: 9000 });
const take = (c: Conductor, n: number): Step[] => Array.from({ length: n }, () => c.next());
const started = (level: number) => { const c = new Conductor(); c.want = calm(level); take(c, 64); return c; };

test('the title screen keeps its arrangement: drums, then the arpeggio, then twice as fast', () => {
  const s = take(new Conductor(), 16 * 17), at = (bar: number) => s[bar * 16].level;
  assert.deepEqual([at(0), at(3), at(4), at(7), at(8), at(15), at(16)], [1, 1, 2, 2, 3, 3, 1]);
  const arps = (l: number) => Array.from({ length: 16 }, (_, i) => hits('calm', 0, i, l).filter(h => h.key.startsWith('arp')).length).reduce((a, b) => a + b);
  assert.deepEqual([arps(0), arps(1), arps(2), arps(3)], [0, 0, 8, 16]); assert.ok(arps(FULL) > 16);
});
test('a small lift lands on the next beat, and calming down waits for the end of a phrase', () => {
  const c = started(1); take(c, 2); c.want = calm(3);
  const up = take(c, 14); assert.deepEqual(up.slice(0, 3).map(s => s.level), [1, 1, 3]);
  c.want = calm(1); let s = c.next(); while (s.level === 3) s = c.next();
  assert.equal(s.step, 0); assert.equal(s.bar % 2, 0);
});
test('multiball builds with a drum roll and lands on the bar', () => {
  const c = started(1); take(c, 5); c.want = calm(FULL);
  const build = take(c, 11);
  assert.equal(build[0].riser, 11); assert.ok(build.slice(1).every(s => s.riser === 0));
  assert.ok(build.every(s => s.level === 1 && s.hits.some(h => h.key === 'snare')));
  const s = c.next(); assert.equal(s.step, 0); assert.equal(s.level, FULL);
});
test('a multiball that ends before it lands is forgotten', () => {
  const c = started(1); take(c, 3); c.want = calm(FULL); take(c, 2); c.want = calm(1);
  assert.ok(take(c, 40).every(s => s.level === 1));
});
test('the bears arrive on a bar and leave on a beat', () => {
  const c = started(2); take(c, 7); c.want = boss(); const wait = take(c, 9); assert.ok(wait.every(s => s.section === 'calm'));
  const s = c.next(); assert.equal(s.section, 'boss'); assert.equal(s.step + s.bar, 0); assert.ok(Math.abs(s.dur - 15 / BPM.boss) < 1e-9);
  take(c, 4); c.want = calm(2); take(c, 3); const t = c.next(); assert.equal(t.section, 'calm'); assert.equal(t.step, 0);
});
test('tempo glides and settles', () => {
  const c = started(1), a = c.next().dur; c.want = calm(1, BPM.calm * 1.06); const b = c.next().dur; take(c, 60); const z = c.next().dur;
  assert.ok(b < a && b > z); assert.ok(Math.abs(z - 15 / (BPM.calm * 1.06)) < 1e-4);
});
test('every sound the band can ask for is made in advance', () => {
  const keys = new Set(allKeys()), c = new Conductor();
  for (let i = 0; i < 6000; i++) { if (i % 37 === 0) c.want = { ...(i % 3 ? calm(i % 5) : boss(1 + (i % 4))), air: i % 2 === 0 }; for (const h of c.next().hits) assert.ok(keys.has(h.key), h.key); }
});
test('effects take their notes from the chord', () => {
  for (const set of Object.values(CHORDS)) for (const ch of set) {
    const pcs = ch.map(n => n % 12); assert.ok(pcs.includes(rootOf(ch) % 12));
    let last = 0; for (let i = 0; i < 9; i++) { const n = chordTone(ch, 72, i); assert.ok(n > last && n >= 72 && pcs.includes(n % 12)); last = n; }
  }
  assert.deepEqual(CHORDS.calm.map(c => rootOf(c) % 12), [9, 5, 0, 7]);
});
test('the music follows the game', () => {
  const g = new Game(3); assert.equal(sceneFor(g, 0, false).level, 'song');
  g.start(); assert.equal(sceneFor(g, 2, false).level, 0);
  g.phase = 'play'; assert.equal(sceneFor(g, 0, false).level, 1); assert.equal(sceneFor(g, HEAT.shot, false).level, 2);
  g.combo = 3; assert.equal(sceneFor(g, 0, false).level, 3); g.combo = 0;
  g.expiry = 5; assert.equal(sceneFor(g, 0, false).level, FULL); g.expiry = 0;
  g.mode = 'squeeze'; assert.equal(sceneFor(g, 0, false).level, FULL); g.mode = '';
  g.market.state = 'bear'; assert.ok(sceneFor(g, 0, false).bpm < BPM.calm); assert.equal(sceneFor(g, 0, false).cut, 520);
  g.market.state = 'normal'; g.boss.wake(1); assert.equal(sceneFor(g, 0, false).section, 'boss'); g.boss.hp = 1; assert.equal(sceneFor(g, 0, false).level, FULL);
  g.boss.sleep(g.world); assert.ok(sceneFor(g, 0, false, POOL).cut < 1000 && sceneFor(g, 0, false, ROOF).cut > sceneFor(g, 0, false).cut); assert.ok(sceneFor(g, 0, false, ROOF).air && !sceneFor(g, 0, false).air); g.boss.wake(1);
  g.boss.state = 'die'; assert.equal(sceneFor(g, 0, false).section, 'calm');
  assert.ok(sceneFor(g, 0, true).cut < 500); assert.ok(cool(1, 7) < 0.4);
});
