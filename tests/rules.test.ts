import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/physics/world';
import { Game } from '../src/rules/game';
import { BOSSES } from '../src/rules/boss';
import { BOSS_STAGES, LAST, MISSIONS } from '../src/rules/missions';
import { MODES, type ModeId } from '../src/rules/modes';
import { CODE, SECRETS } from '../src/rules/secrets';
import { LEVERAGE, PAY, RANKS, money, shortMoney } from '../src/rules/scoring';
import { MAX_CANDLES, Market } from '../src/rules/market';
import { LOOKS } from '../src/render/portraits';
import { OPTIONS, pixelRatio, plainGraphics, QualityGovernor, resolve } from '../src/render/quality';
import { Rng } from '../src/rng';
import { addScore, defaults, parseSave, qualifies } from '../src/save';
import { ABYSS, CANDLES, FED, FLIPPERS, FLOOR_Z, HELIPAD, POOL, ROOF, STREET, VAULT } from '../src/table/layout';

/** A game with a ball parked out of the way, so rules can be driven by hand. */
function playing(seed = 7): Game {
  const g = new Game(seed); g.start(); g.phase = 'play'; g.saveLeft = 0; g.skillLive = false; g.fx.length = 0;
  return g;
}
const send = (g: Game, id: string, x = 25, y = 50) => { g.world.events.push({ id, x, y, z: 0, v: 100, ball: 1 }); g.step(); };
const waitUntil = (g: Game, ok: () => boolean, s: number) => { for (let i = 0; i < s * 1000 && !ok(); i++) { g.step(); } assert.ok(ok(), 'condition not reached in time'); };
/** Leaves one ball sitting in the plunger lane, counted as in play, so nothing drains while time passes. */
const park = (g: Game) => { g.world.clearBalls(); g.world.addBallAtPlunger().entered = true; g.saveLeft = 0; };
const keep = (g: Game) => { if (g.world.balls.length !== 1 || g.world.balls[0].x < 100) park(g); };
const hitBoss = (g: Game) => send(g, g.boss.lair.solid, g.boss.x, g.boss.y);
const beat = (g: Game) => { for (let i = 0; i < 400 && g.boss.fighting; i++) { keep(g); hitBoss(g); for (let k = 0; k < 230; k++) g.step(); } assert.ok(!g.boss.fighting, 'bear beaten'); };
const hold = (g: Game, ok: () => boolean, s: number, maybe = false) => { for (let i = 0; i < s * 1000 && !ok(); i++) { keep(g); g.step(); } if (!maybe) assert.ok(ok(), 'condition not reached in time'); };
function fight(i: number): Game { const g = playing(11 + i); g.rank = BOSS_STAGES[i]; park(g); (g as unknown as { wakeBoss(): void }).wakeBoss(); waitUntil(g, () => g.boss.fighting, 5); g.fx.length = 0; return g; }

/* ---------- Scoring and rules ---------- */
test('every target pays its listed price, doubled in a bull market', () => {
  const list: [string, number][] = [['bumper0', PAY.bumper[0]], ['slingL', PAY.sling], ['candle0', PAY.candle], ['eps0', PAY.eps], ['spin', PAY.spin], ['inlaneL', PAY.inlane], ['outlaneL', PAY.outlane], ['rampL', PAY.ramp], ['orbitR', PAY.orbit], ['gold1', PAY.gold], ['call0', PAY.option], ['elevator', PAY.elevator], ['disc', PAY.disc], ['lane1', PAY.topLane], ['corkscrew', PAY.corkscrew], ['moonshot', PAY.moonshot], ['skybridge', PAY.skybridge], ['coaster', PAY.coaster], ['hatch', PAY.hatch], ['subN', PAY.subway], ['subS', PAY.subway], ['fomo0', PAY.fomo], ['ipo0', PAY.ipo], ['dark0', PAY.dark], ['crate0', PAY.crate], ['bull', PAY.bull], ['sonar', PAY.sonar], ['bumper13', PAY.bumper[0]]];
  for (const [id, v] of list) for (const bull of [false, true]) { const g = playing(); if (bull) g.market.enter('bull', 30); send(g, id); assert.equal(g.score, v * (bull ? 2 : 1), id); }
});
test('B-U-L-L lanes raise leverage up to 10x and flippers rotate the lights', () => {
  const g = playing();
  for (let k = 1; k <= 4; k++) { for (const i of [0, 1, 2, 3]) send(g, 'lane' + i); assert.equal(LEVERAGE[g.leverage], [1, 2, 3, 5, 10][k]); for (let i = 0; i < 1100; i++) g.step(); assert.deepEqual(g.lanes, [false, false, false, false]); }
  send(g, 'lane0'); g.setFlipper(1, true); assert.deepEqual(g.lanes, [false, true, false, false]);
});
test('candlestick bank: breakout, reset, and multiball lit', () => {
  const g = playing();
  for (let n = 0; n < 2; n++) {
    for (const c of CANDLES) { g.world.byId.get(c.id)!.enabled = false; send(g, c.id); }
    for (let i = 0; i < 2500; i++) g.step();
    assert.ok(CANDLES.every(c => g.world.byId.get(c.id)!.enabled) && !g.candles.some(Boolean));
  }
  assert.ok(g.squeezeLit);
});
test('E-P-S lights both bailouts, and a bailout really returns the ball', () => {
  const g = playing(); g.world.kickback.L = g.world.kickback.R = false;
  for (const i of [0, 1, 2]) send(g, 'eps' + i);
  assert.ok(g.world.kickback.L && g.world.kickback.R);
  for (const x of [22.2, 77.8]) { const w = new World(1); w.kickback.L = w.kickback.R = true; const b = w.addBall(x, 28, 0, -30); let low = 99, top = 0; for (let i = 0; i < 900; i++) { w.step(); low = Math.min(low, b.y); if (low < 26) top = Math.max(top, b.y); } assert.ok(low > 12 && top > 46, `x ${x}: low ${low}, returned to ${top}`); }
});
test('the whole career can be finished in order, bosses included', () => {
  const g = Object.assign(playing(3), {
    zoneClear(this: Game) { park(this); }, visit(this: Game, z: number) { (this as unknown as { progress(e: string): void }).progress('zone' + z); },
  }); g.rank = 0;
  const shots: Record<number, string[]> = {
    0: Array(15).fill('bumper11'), 1: Array(15).fill('spin'), 2: ['candle0', 'candle1', 'candle2'], 4: ['eps0', 'eps1', 'eps2', 'fed'], 5: ['zone4', 'dark0', 'dark2'],
    6: ['subN', 'orbitR', 'elevator'], 8: ['gold0', 'gold1', 'gold2', 'gold3', 'vault'], 9: ['rampL', 'rampR', 'rampR', 'rampL'], 10: ['ipo0', 'ipo1', 'ipo2', 'helipad'], 12: ['orbitL', 'rampL', 'fed', 'elevator', 'coaster', 'hatch'],
    13: ['fed', 'rampL', 'rampR'], 14: ['corkscrew', 'coaster'], 16: ['rampR', 'rampL', 'rampR', 'rampL'], 17: ['zone0', 'zone1', 'zone2', 'zone3', 'zone4'], 18: Array(2 * 8).fill('bull'), 20: Array(12).fill('orbitL'),
  };
  for (let r = 0; r <= LAST; r++) {
    assert.equal(g.rank, r, `at ${RANKS[r]}`); const before = g.score;
    if (MISSIONS[r].boss !== undefined) { waitUntil(g, () => g.boss.fighting, 8); park(g); beat(g); waitUntil(g, () => g.rank > r, 6); }
    else { g.zoneClear(); g.mode = ''; // Going Public rightly starts a multiball
      for (const s of shots[r]) { if (/^zone/.test(s)) { g.visit(+s[4]); continue; } send(g, s); if (s === 'bull') for (let i = 0; i < 300; i++) { keep(g); g.step(); } } }
    assert.ok(g.score - before >= MISSIONS[r].reward, MISSIONS[r].name);
  }
  assert.equal(g.rank, LAST); assert.equal(g.finales, 2); assert.equal(g.mission.count, 0); assert.equal(RANKS.length, MISSIONS.length); assert.equal(LOOKS.length, RANKS.length);
});
test('missions ignore the wrong shots', () => {
  const g = playing(); g.rank = 16; send(g, 'rampL'); assert.equal(g.mission.count, 0); send(g, 'rampR'); send(g, 'rampR'); assert.equal(g.mission.count, 1);
  g.rank = 9; g.mission = { count: 0, mask: 0 }; for (let i = 0; i < 4; i++) send(g, 'rampL'); assert.equal(g.mission.count, 2);
});
test('multiball: three balls, jackpots, super jackpot, then a clean end', () => {
  const g = playing(); g.world.clearBalls(); g.world.addBall(FED.x, FED.y); g.squeezeLit = true;
  waitUntil(g, () => g.multiball, 1);
  let most = 0; for (let i = 0; i < 6000; i++) { g.step(); most = Math.max(most, g.world.balls.length); }
  assert.equal(most, 3);
  if (!g.multiball) return;
  let s = g.score; send(g, 'rampL'); assert.ok(g.score - s >= PAY.jackpot); s = g.score; send(g, 'rampL'); assert.ok(g.score - s < PAY.jackpot);
  send(g, 'rampR'); s = g.score; send(g, 'fed'); assert.ok(g.score - s >= PAY.superJackpot);
});
test('market: hot play starts a bull run, a bear market ends by buying the dip', () => {
  const g = playing(); for (let i = 0; i < 8; i++) g.market.hit(13); g.step(); assert.equal(g.market.state, 'bull'); assert.equal(g.multiplier, 2);
  for (let i = 0; i < 31_000 && g.market.state === 'bull'; i++) g.market.update(0.001, true); assert.equal(g.market.state, 'normal');
  const b = playing(); b.market.hit(-90); b.step(); assert.equal(b.market.state, 'bear'); const s = b.score; send(b, 'rampR'); assert.ok(b.score - s >= PAY.buyTheDip); assert.equal(b.market.state, 'normal');
});
test('the price chart stays sane for a simulated hour', () => {
  const m = new Market(new Rng(4)), r = new Rng(5);
  for (let i = 0; i < 3600 * 60; i++) { if (r.next() < 0.03) m.hit((r.next() - 0.4) * 30); m.update(1 / 60, true); }
  assert.equal(m.candles.length, MAX_CANDLES);
  for (const c of m.candles) assert.ok(c.h >= Math.max(c.o, c.c) && c.l <= Math.min(c.o, c.c) && c.l > 0 && Number.isFinite(c.h));
});
test('black swan pays the counting-down value once', () => {
  const g = playing(); g.swan = { shot: 'orbitL', left: 8 }; const v = g.swanValue; assert.ok(v > PAY.swanMin && v < PAY.swanMax); send(g, 'orbitL'); assert.ok(g.score >= v - 20_000); assert.equal(g.swan, null);
});
test('ball save returns the ball; without it the ball ends and pays the dividend', () => {
  const g = playing(); g.saveLeft = 5; g.world.clearBalls(); send(g, 'drain'); assert.equal(g.phase, 'play'); waitUntil(g, () => g.world.balls.length === 1 && g.world.balls[0].x < 100, 5);
  const h = playing(); send(h, 'rampL'); h.leverage = 2; h.world.clearBalls(); const s = h.score; send(h, 'drain'); assert.equal(h.phase, 'bonus'); assert.equal(h.score - s, 10_000 * 3); waitUntil(h, () => h.phase === 'ready' && h.ball === 2, 5);
});
test('tilt kills flippers, scoring and ball save, then clears for the next ball', () => {
  const g = playing(); g.saveLeft = 9; for (let i = 0; i < 6; i++) { g.nudge(1); for (let k = 0; k < 150; k++) g.step(); }
  assert.ok(g.tilted); g.setFlipper(0, true); assert.equal(g.world.flippers[0].pressed, false); const s = g.score; send(g, 'bumper0'); assert.equal(g.score, s);
  g.world.clearBalls(); send(g, 'drain'); waitUntil(g, () => g.phase === 'ready', 4); assert.ok(!g.tilted);
});
test('a tilted ball in the Fed is still released', () => {
  const g = playing(); g.world.clearBalls(); g.world.addBall(FED.x, FED.y); g.tilted = true; for (let i = 0; i < 1500; i++) g.step(); assert.ok(!g.world.balls.some(b => b.mode === 'held'));
});
test('three balls then game over; a new game starts clean', () => {
  const g = new Game(5); g.start();
  for (let b = 1; b <= 3; b++) { assert.equal(g.ball, b); g.phase = 'play'; g.saveLeft = 0; g.extraBalls = 0; g.world.clearBalls(); send(g, 'drain'); waitUntil(g, () => g.phase !== 'bonus', 5); }
  assert.equal(g.phase, 'over'); g.start(); assert.equal(g.score, 0); assert.equal(g.rank, 0); assert.equal(g.ball, 1); assert.equal(g.world.balls.length, 1);
});
test('quitting in the middle of multiball leaves nothing behind', () => {
  const g = playing(); g.squeezeLit = true; g.world.clearBalls(); g.world.addBall(FED.x, FED.y); for (let i = 0; i < 2500; i++) g.step();
  g.quit(); for (let i = 0; i < 5000; i++) g.step(); assert.equal(g.world.balls.length, 0); g.start(); for (let i = 0; i < 5000; i++) g.step(); assert.equal(g.world.balls.length, 1);
});

/* ---------- New on the V2 table ---------- */
test('one button moves every flipper on its side', () => {
  const g = playing(); g.setFlipper(0, true); assert.deepEqual(g.world.flippers.map(f => f.pressed), FLIPPERS.map(f => f.side === 1));
  g.setFlipper(0, false); g.setFlipper(1, true); assert.deepEqual(g.world.flippers.map(f => f.pressed), FLIPPERS.map(f => f.side === -1));
});
test('the Vault: gold opens it, three deposits start a four-ball Bank Run, and the pot pays out', () => {
  const g = playing(); g.rank = 6; const gold = () => { for (const i of [0, 1, 2, 3]) send(g, 'gold' + i); for (let i = 0; i < 1300; i++) g.step(); };
  send(g, 'vault'); assert.equal(g.locks, 0);
  for (let n = 1; n <= 2; n++) { gold(); assert.ok(g.vaultOpen); send(g, 'vault'); assert.equal(g.locks, n); assert.ok(!g.vaultOpen); }
  gold(); g.world.clearBalls(); g.world.addBall(VAULT.x, VAULT.y); g.step(); assert.equal(g.mode, 'bankRun'); g.saveLeft = 60;
  let most = 0; for (let i = 0; i < 6000 && g.mode === 'bankRun'; i++) { g.step(); most = Math.max(most, g.world.balls.length); } assert.equal(most, 4);
  g.mode = 'bankRun'; g.market.state = 'normal'; g.jackpots.vault = true; g.vaultPot = PAY.vaultPot; send(g, 'gold0'); assert.equal(g.vaultPot, PAY.vaultPot + PAY.vaultPotStep);
  const s = g.score; send(g, 'vault'); assert.ok(g.score - s >= PAY.vaultPot + PAY.vaultPotStep); assert.ok(!g.jackpots.vault);
  send(g, 'orbitL'); assert.ok(g.jackpots.vault, 'a withdrawal relights the vault');
});
test('a ball in the Vault always comes back out', () => {
  const g = playing(); g.world.clearBalls(); g.world.addBall(VAULT.x, VAULT.y); for (let i = 0; i < 1800; i++) g.step(); assert.ok(!g.world.balls.some(b => b.mode === 'held'));
});
test('Options Expiry pays more with every hit, then the targets come back', () => {
  const g = playing(); for (const id of ['call0', 'call1', 'put0', 'put1']) { g.world.byId.get(id)!.enabled = false; send(g, id); } assert.ok(g.expiry > 0);
  let s = g.score; send(g, 'slingL'); assert.equal(g.score - s, PAY.sling + PAY.expiry); s = g.score; send(g, 'slingL'); assert.equal(g.score - s, PAY.sling + PAY.expiry + PAY.expiryStep);
  park(g); waitUntil(g, () => g.expiry <= 0, 22); assert.ok(!g.options.some(Boolean)); assert.ok(g.world.byId.get('put1')!.enabled);
});
test('quick shots chain into combos, slow ones do not', () => {
  const g = playing(); g.rank = 6; send(g, 'orbitL'); send(g, 'orbitR'); assert.equal(g.combo, 2); const s = g.score; send(g, 'orbitL'); assert.equal(g.score - s, PAY.orbit + PAY.combo * 2);
  park(g); for (let i = 0; i < 6000; i++) g.step(); send(g, 'orbitL'); assert.equal(g.combo, 1);
});
/* ---------- New in 3D ---------- */
test('every career stage names shots that exist, and the bosses stand every fourth stage', () => {
  assert.deepEqual(BOSS_STAGES, [3, 7, 11, 15, 19]); assert.equal(BOSSES.length, 5); assert.equal(SECRETS.length, 12); assert.equal(Object.keys(MODES).length, 5);
});
test('all five multiballs start, reach their full number of balls, and end cleanly', () => {
  const setup: Record<ModeId, (g: Game) => void> = {
    squeeze: g => { g.squeezeLit = true; g.world.addBall(FED.x, FED.y); }, bankRun: g => { g.vaultOpen = true; g.locks = 2; g.world.addBall(VAULT.x, VAULT.y); },
    liquidity: g => { g.abyssOpen = true; g.dives = 9; g.world.addBall(ABYSS.x, ABYSS.y, 0, 0, POOL); }, ipoDay: g => { g.ipoLit = true; g.world.addBall(HELIPAD.x, HELIPAD.y, 0, 0, ROOF); },
    flashCrash: g => { g.crashLit = true; g.world.addBall(50, 60).entered = true; g.world.events.push({ id: 'bull', x: 50, y: 150, z: 0, v: 200, ball: 1 }); },
  };
  for (const id of Object.keys(MODES) as ModeId[]) {
    const g = playing(8); g.rank = 6; g.world.clearBalls(); setup[id](g); waitUntil(g, () => g.mode === id, 2);
    let most = 0; for (let i = 0; i < 14_000 && g.mode === id; i++) { g.saveLeft = 5; g.step(); most = Math.max(most, g.world.balls.length); }
    assert.ok(most >= MODES[id].balls + 1, `${id}: ${most} balls`);
    g.saveLeft = 0; for (let i = 0; i < 90_000 && g.phase === 'play'; i++) { g.saveLeft = 0; g.step(); } assert.notEqual(g.phase, 'play', id + ' ends'); assert.equal(g.mode, '');
  }
});
test('each multiball pays its jackpots and its super jackpot', () => {
  const run = (id: ModeId, first: string[], last: string) => {
    const g = playing(); g.rank = 6; park(g); const h = g as unknown as { startMode(i: ModeId): void; pops: { n: number }; pending: number }; h.startMode(id); h.pops.n = h.pending = 0;
    for (const s of first) { g.market.state = 'normal'; const b = g.score; send(g, s); assert.ok(g.score - b >= PAY.jackpot, `${id} ${s}`); }
    g.market.state = 'normal'; const b = g.score; send(g, last); assert.ok(g.score - b >= PAY.superJackpot, `${id} ${last}`);
  };
  run('squeeze', ['rampL', 'rampR'], 'fed'); run('liquidity', ['hatch'], 'abyss'); run('ipoDay', ['coaster'], 'helipad');
});
test('Flash Crash is primed by C-R-A-S-H, one letter at a time', () => {
  const g = playing(); park(g); for (let i = 0; i < 60_000 && !g.crashLit; i++) { keep(g); if (i % 400 === 0) send(g, 'crash' + g.rover); else g.step(); }
  assert.ok(g.crashLit); send(g, 'bull'); assert.equal(g.mode, 'flashCrash');
});
test('the Fed has a trapdoor to the Dark Pool, and the crane lifts to the Rooftop', () => {
  const g = playing(); g.sinkOpen = true; g.world.clearBalls(); g.world.addBall(FED.x, FED.y).entered = true; waitUntil(g, () => g.world.balls[0]?.floor === POOL && g.world.balls[0].mode === 'free', 6);
  const c = playing(); c.world.clearBalls(); send(c, 'crane'); assert.ok(c.score >= PAY.crane);
});
test('losing a ball on an upper floor costs nothing: it falls a floor', () => {
  for (const [f, y] of [[ROOF, 131], [POOL, 14]] as const) { const g = playing(); g.world.clearBalls(); const b = g.world.addBall(50, y, 0, -40, f); b.entered = true; waitUntil(g, () => b.floor === STREET && b.mode === 'free', 9); assert.equal(g.phase, 'play'); assert.equal(g.ball, 1); }
});
test('ball save only runs down on the Trading Floor', () => {
  const g = playing(); g.world.clearBalls(); const b = g.world.addBall(50, 160, 0, 0, ROOF); b.entered = true; g.saveLeft = 5; for (let i = 0; i < 300; i++) g.step(); assert.equal(g.saveLeft, 5);
});

/* ---------- Bosses ---------- */
test('a bear can be hurt by the ball and by shots, counts double when stunned, and keeps his wounds between balls', () => {
  const g = fight(2), full = g.boss.hp; hitBoss(g); assert.equal(g.boss.hp, full - 1); hitBoss(g); assert.equal(g.boss.hp, full - 1, 'one bounce counts once');
  send(g, 'rampL'); assert.equal(g.boss.hp, full - 3); send(g, 'fed'); assert.ok(g.boss.stun > 0); const h = g.boss.hp; send(g, 'vault'); assert.equal(g.boss.hp, h - 6);
  g.boss.hp = 10; g.saveLeft = 0; g.world.clearBalls(); send(g, 'drain'); assert.equal(g.phase, 'bonus'); assert.ok(g.boss.hp > 10 && g.boss.hp < full); waitUntil(g, () => g.phase === 'ready', 5); assert.ok(g.boss.active);
});
test('a real ball bounces off every real boss, on his own floor', () => {
  for (const i of [0, 1, 2, 3, 4]) {
    const g = fight(i), hp = g.boss.hp, l = g.boss.lair; g.world.clearBalls(); const b = g.world.addBall(g.boss.x, g.boss.y - 14, 0, 220, l.floor); b.entered = true; for (let k = 0; k < 300 && g.boss.hp === hp; k++) g.step(); assert.ok(g.boss.hp < hp, BOSSES[i].name);
  }
});
test('margin calls freeze a flipper that does nothing, and bounce back off one that flips in time', () => {
  for (const flipIt of [false, true]) {
    const g = fight(0); hold(g, () => g.boss.papers.some(p => p.live), 20);
    const p = g.boss.papers.find(q => q.live)!, hp = g.boss.hp, f = g.world.flippers[p.flipper]; hold(g, () => p.time - p.t < 0.2, 5);
    if (flipIt) { g.setFlipper(f.side === 1 ? 0 : 1, true); hold(g, () => !p.live, 3); assert.ok(g.boss.hp <= hp - 2); assert.ok(f.frozen <= 0); }
    else { hold(g, () => !p.live, 3); assert.equal(g.boss.hp, hp); assert.ok(f.frozen > 0); g.setFlipper(f.side === 1 ? 0 : 1, true); hold(g, () => false, 0.1, true); assert.ok(f.angle < f.def.rest + 0.01, 'frozen flipper stays down'); hold(g, () => f.frozen <= 0 && f.angle > f.def.rest + 0.3, 4); }
  }
});
test('The Big Short takes a cut and pays double when hit in time', () => {
  const g = fight(2); g.score = 10_000_000; hold(g, () => g.boss.pot > 0, 60); const pot = g.boss.pot; assert.ok(pot >= 390_000); const s = g.score; g.boss.open = 0; hitBoss(g); assert.ok(g.score - s >= pot * 2); assert.equal(g.boss.pot, 0);
});
test('his PUT wall is solid, breaks when hit, and goes away by itself', () => {
  const g = fight(2); hold(g, () => g.world.byId.get('shield1')!.enabled, 60);
  const t = g.world.byId.get('shield1')!; g.world.clearBalls(); const b = g.world.addBall((t.x1 + t.x2) / 2, Math.min(t.y1, t.y2) - 5, 0, 150); b.entered = true; for (let i = 0; i < 60; i++) g.step(); assert.ok(!t.enabled); assert.ok(b.vy < 60);
  hold(g, () => !g.world.byId.get('shield0')!.enabled, 20);
});
test('the Whale dives out of reach, then comes up open', () => {
  const g = fight(1); hold(g, () => g.boss.under > 0, 60); const hp = g.boss.hp; assert.ok(!g.world.byId.get('bossDeep')!.enabled); send(g, 'rampL'); assert.equal(g.boss.hp, hp - 1, 'shots do half under water'); hold(g, () => g.boss.under <= 0, 10); assert.ok(g.boss.vulnerable); hitBoss(g); assert.equal(g.boss.hp, hp - 3);
});
test('nothing of a boss is left behind after quitting or losing', () => {
  for (const i of [1, 2, 3]) { const g = fight(i); g.quit(); assert.ok(!g.boss.active && !g.world.byId.get(g.boss.lair.solid)!.enabled); g.start(); for (let k = 0; k < 4000; k++) g.step(); assert.ok(!g.boss.active); assert.equal(g.rank, 0); }
});
test('boss practice starts at the boss, ends when he falls, and is marked as practice', () => {
  for (const i of [0, 1, 2, 3, 4]) { const g = new Game(9); g.startPractice(i); g.phase = 'play'; waitUntil(g, () => g.boss.fighting, 8); assert.equal(g.boss.index, i); park(g); beat(g); waitUntil(g, () => g.phase === 'over', 6); assert.ok(g.practice && g.practiceWon); g.start(); assert.ok(!g.practice && !g.practiceWon); }
});

/* ---------- Secrets ---------- */
const found = (g: Game, id: string) => { assert.ok(g.secrets.found.has(id), id); assert.equal(g.fx.filter(f => f.t === 'secret' && f.id === id).length, 1, id + ' is announced for the save'); };
const wait = (g: Game, s: number) => { for (let i = 0; i < s * 1000; i++) { keep(g); g.step(); } };
const RECIPES: Record<string, () => Game> = {
  code: () => { const g = new Game(4); g.start(); for (const s of CODE) { g.setFlipper(s as 0 | 1, true); g.step(); g.setFlipper(s as 0 | 1, false); g.step(); } return g; },
  // The way in is a real passage, so roll a ball into it.
  service: () => { const g = playing(); g.world.clearBalls(); const b = g.world.addBall(50, 220); b.entered = true; g.world.sendBall(b.id, 'service'); for (let i = 0; i < 3000 && !g.secrets.found.size; i++) g.step(); return g; },
  hold: () => { const g = playing(); park(g); g.setFlipper(0, true); g.setFlipper(1, true); wait(g, 9.2); return g; },
  soft: () => { const g = new Game(4); g.start(); for (let n = 0; n < 3; n++) { waitUntil(g, () => g.world.ballOnPlunger() !== null, 10); g.setPlunger(true); for (let i = 0; i < 40; i++) g.step(); g.setPlunger(false); for (let i = 0; i < 400; i++) g.step(); } return g; },
  slots: () => { const g = playing(); for (const i of [0, 1, 2]) send(g, 'slot' + i); return g; },
  door: () => { const g = playing(); for (let i = 0; i < 45; i++) send(g, 'door'); return g; },
  spin: () => { const g = playing(); for (let i = 0; i < 24; i++) send(g, 'spin'); return g; },
  tour: () => { const g = playing(); const stops: [number, number, number][] = [[50, 60, STREET], [50, 145, STREET], [47, 212, STREET], [50, 160, ROOF], [50, 50, POOL]]; g.world.clearBalls(); const b = g.world.addBall(50, 60); b.entered = true; for (const [x, y, f] of stops) { Object.assign(b, { x, y, floor: f, z: FLOOR_Z[f], vx: 0, vy: 0, mode: 'free' }); g.step(); } return g; },
  matador: () => { const g = playing(); g.rank = 6; park(g); for (let i = 0; i < 40 && !g.secrets.found.size; i++) { send(g, 'bull'); wait(g, 0.3); } return g; },
  nerve: () => { const g = playing(); g.swan = { shot: 'orbitL', left: 2 }; send(g, 'orbitL'); return g; },
  order: () => { const g = playing(); for (const i of [0, 1, 2]) send(g, 'bumper' + i); return g; },
  shell: () => { const g = playing(); g.world.clearBalls(); const b = g.world.addBall(50, 50, 0, 0, POOL); b.entered = true; for (let i = 0; i < 4; i++) { g.world.events.push({ id: 'hollow', x: 30, y: 50, z: FLOOR_Z[POOL], v: 90, ball: b.id }); g.step(); } waitUntil(g, () => b.floor === STREET && b.mode === 'free', 5); return g; },
};
for (const s of SECRETS) test(`secret ${s.id} can be found, once`, () => { found(RECIPES[s.id](), s.id); });
test('near misses do not give a secret away', () => {
  const g = playing(); for (const i of [0, 2, 1]) send(g, 'bumper' + i); for (const i of [0, 2, 1]) send(g, 'slot' + i); for (let i = 0; i < 20; i++) send(g, 'spin'); park(g); g.setFlipper(0, true); wait(g, 10);
  assert.equal(g.secrets.found.size, 0);
});
test('a secret pays less the second time, nothing new is recorded, and practice finds do not count', () => {
  const g = playing(); g.market.state = 'normal'; g.secrets.find('door'); const a = g.score; assert.equal(a, PAY.secret); g.secrets.find('door'); assert.equal(g.score - a, PAY.secret / 4); assert.equal(g.fx.filter(f => f.t === 'secret').length, 1);
  const p = new Game(1); p.startPractice(0); p.phase = 'play'; p.secrets.find('door'); assert.equal(p.secrets.found.size, 0);
});
test('finding the last secret pays the grand prize', () => {
  const g = playing(); for (const s of SECRETS.slice(1)) g.secrets.found.add(s.id); g.market.state = 'normal'; g.secrets.find(SECRETS[0].id); assert.ok(g.secrets.all); assert.equal(g.score, PAY.secret + PAY.allSecrets);
});

/* ---------- Saves and text ---------- */
test('damaged save files fall back to safe values', () => {
  for (const bad of [null, '', '{', 'null', '[]', '42', '{"scores":5,"settings":7}', '{"scores":[{"name":1}],"settings":{"sfx":"loud","quality":"ultra"}}']) assert.deepEqual(parseSave(bad), defaults());
  const s = parseSave('{"scores":[{"name":"ab<b>","score":9e99,"rank":99}],"settings":{"sfx":5,"music":-1}}'); assert.equal(s.scores[0].name, 'ABB'); assert.equal(s.scores[0].rank, 20); assert.equal(s.settings.sfx, 1); assert.equal(s.settings.music, 0);
});
test('the camera setting is remembered', () => {
  assert.equal(parseSave('{"settings":{"camera":"full"}}').settings.camera, 'full'); assert.equal(parseSave('{"settings":{"camera":7}}').settings.camera, 'follow');
});
test('high scores stay sorted, capped at ten, and survive a round trip', () => {
  const s = defaults(); assert.ok(qualifies(s, 2_000)); assert.ok(!qualifies(s, 100)); assert.equal(addScore(s, { name: 'me', score: 600_000_000, rank: 4 }), 0); assert.equal(s.scores.length, 10); assert.equal(s.scores[0].name, 'ME-'); assert.deepEqual(parseSave(JSON.stringify(s)), s);
});
test('money is formatted as dollars', () => {
  assert.equal(money(0), '$0'); assert.equal(money(1234567), '$1,234,567'); assert.equal(shortMoney(5000), '$5K'); assert.equal(shortMoney(2_500), '$2.5K'); assert.equal(shortMoney(1_000_000), '$1M'); assert.equal(shortMoney(1_500_000), '$1.5M'); assert.equal(shortMoney(1_250_000), '$1.25M');
});
test('graphics step down on slow machines, stay put on fast ones, and respect a manual choice', () => {
  const feed = (q: QualityGovernor, fps: number, s: number) => { for (let i = 0; i < fps * s; i++) q.frame(1 / fps); };
  for (const fps of [60, 75, 144, 240]) { const q = new QualityGovernor('auto'); feed(q, fps, 60); assert.equal(q.level, 2); }
  const mid = new QualityGovernor('auto'); feed(mid, 30, 6); assert.equal(mid.level, 1);
  const bad = new QualityGovernor('auto'); feed(bad, 3, 40); assert.equal(bad.level, 0); assert.equal(bad.scale, 0.5);
  const one = new QualityGovernor('auto'); feed(one, 60, 5); one.frame(0.4); feed(one, 60, 5); assert.equal(one.level, 2);
  const fixed = new QualityGovernor('high'); feed(fixed, 10, 30); assert.equal(fixed.level, 2);
});
test('HEN tops the Rich List', () => {
  assert.deepEqual(defaults().scores.map(r => r.name), ['HEN', 'WBF', 'JPX', 'GKO', 'RAY', 'AAA', 'CTH', 'MJB', 'LEN', 'IOU']);
});
test('found secrets are kept in the save, and made-up ones are dropped', () => {
  const s = defaults(); s.secrets = SECRETS.map(q => q.id); assert.deepEqual(parseSave(JSON.stringify(s)), s);
  assert.deepEqual(parseSave('{"secrets":["code","code","nonsense",7]}').secrets, ['code']); assert.deepEqual(parseSave('{"secrets":5}').secrets, []);
});
test('a 30 Hz TV is not mistaken for a slow computer', () => {
  const feed = (q: QualityGovernor, fps: number, s: number) => { for (let i = 0; i < fps * s; i++) q.frame(1 / fps); };
  for (const hz of [24, 30, 50, 60]) { const q = new QualityGovernor('auto'); q.refresh = hz; feed(q, hz, 30); assert.equal(q.level, 2, hz + ' Hz'); }
  const slow = new QualityGovernor('auto'); slow.refresh = 30; feed(slow, 15, 6); assert.equal(slow.level, 1);
  const odd = new QualityGovernor('auto'); odd.refresh = 0; feed(odd, 60, 10); assert.equal(odd.level, 2);
});
test('each graphics option overrides the preset on its own', () => {
  const plain = plainGraphics(); assert.deepEqual([0, 1, 2].map(l => resolve(l, plain)).map(q => [q.bloom, q.shadows, q.samples]), [[0, 512, 0], [0.24, 1024, 2], [0.24, 2048, 4]]);
  assert.deepEqual(resolve(2, { ...plain, bloom: 'off' }), { ...resolve(2, plain), bloom: 0 }); assert.ok(resolve(0, { ...plain, bloom: 'strong' }).bloom > 0.24);
  for (const k of Object.keys(OPTIONS) as (keyof typeof OPTIONS)[]) { assert.equal(OPTIONS[k][0], plain[k]); for (const v of OPTIONS[k]) for (const n of Object.values(resolve(1, { ...plain, [k]: v }))) assert.ok(Number.isFinite(n), k + ' ' + v); }
});
test('a 4K TV gets the same sharpness at any Windows scaling', () => {
  for (const level of [1, 2]) { const at = (d: number) => pixelRatio(level, d, 2480 / d, 2080 / d) / d; assert.ok(at(3) > at(1) * 0.85, `level ${level}: ${at(3)} against ${at(1)}`); }
});
test('graphics and screen settings survive a round trip, and bad ones fall back', () => {
  const s = defaults(); Object.assign(s.settings, { brightness: 0.7, edge: 0.4, text: 'large', fps: true }); s.settings.graphics.bloom = 'off'; assert.deepEqual(parseSave(JSON.stringify(s)), s);
  assert.deepEqual(parseSave('{"settings":{"graphics":{"bloom":"laser","shadows":3},"brightness":"x","edge":null,"text":"tiny","fps":1}}'), defaults());
  assert.deepEqual(parseSave('{"settings":{"graphics":7}}'), defaults());
});
