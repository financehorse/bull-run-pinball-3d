import { Game } from '../src/rules/game';
import { Bot } from './player';
import { ZONE_NAMES } from '../src/table/layout';
import { SECRETS } from '../src/rules/secrets';
import { RANKS, money } from '../src/rules/scoring';
const N = +(process.argv[2] ?? 100), seed0 = +(process.argv[3] ?? 1), skill = +(process.argv[4] ?? 0.7), practice = process.argv[5];
const income: Record<string, number> = {};
let wins = 0; const inZone = [0, 0, 0, 0, 0], secrets: Record<string, number> = {};
const scores: number[] = [], times: number[] = [], ranks = new Array(RANKS.length).fill(0);
const stats: Record<string, number> = {};
let bad = 0, unfinished = 0, maxBalls = 0; const resc = { nudged: 0, relaunched: 0, escaped: 0 };
const spots: Record<string, number> = {};
const t0 = performance.now(); let steps = 0;
for (let n = 0; n < N; n++) {
  const g = new Game(seed0 * 100003 + n * 7919), bot = new Bot(g, n + 5, skill);
  if (practice) g.startPractice(+practice); else g.start();
  let i = 0, r0 = 0;
  for (; i < 3_600_000 && g.phase !== 'over'; i++) {
    const was = g.score; bot.step(); g.step(); if (g.score !== was) { const ev = g.fx.filter(f => f.t === 'world' || f.t === 'boss').map(f => (f.t === 'world' ? f.ev.id : f.t === 'boss' ? f.name : '').replace(/\d$/, '')).pop() ?? 'timer'; income[ev] = (income[ev] ?? 0) + g.score - was; } if (g.phase === 'play') for (const b of g.world.balls) inZone[b.zone]++; for (const f of g.fx) if (f.t === 'secret') secrets[f.id] = (secrets[f.id] ?? 0) + 1; g.fx.length = 0;
    maxBalls = Math.max(maxBalls, g.world.balls.length);
    if (g.world.rescues.nudged !== r0) { r0 = g.world.rescues.nudged; for (const b of g.world.balls) if (b.rescues) { const k = `${b.floor}:${Math.round(b.ax)},${Math.round(b.ay)}`; spots[k] = (spots[k] ?? 0) + 1; } }
    if (!Number.isFinite(g.score) || g.score < 0) bad++;
    for (const b of g.world.balls) if (!Number.isFinite(b.x + b.y + b.z) || (b.mode === 'free' && (b.x < -0.5 || b.x > 104.5 || b.y > 250.5))) bad++;
  }
  steps += i;
  if (g.phase !== 'over') { unfinished++; console.log('UNFINISHED', n, g.phase, g.world.balls.map(b => [b.mode, b.x.toFixed(1), b.y.toFixed(1)])); }
  scores.push(g.score); times.push(i / 1000); ranks[g.rank]++; if (g.practiceWon) wins++;
  for (const k in g.stats) stats[k] = (stats[k] ?? 0) + g.stats[k];
  for (const k of ['nudged', 'relaunched', 'escaped'] as const) resc[k] += g.world.rescues[k];
}
scores.sort((a, b) => a - b); times.sort((a, b) => a - b);
const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
console.log(`games ${N}  bad ${bad}  unfinished ${unfinished}  maxBalls ${maxBalls}  rescues ${JSON.stringify(resc)}`);
console.log(`score  p10 ${money(q(scores, .1))}  median ${money(q(scores, .5))}  p90 ${money(q(scores, .9))}  max ${money(q(scores, 1))}`);
console.log(`length p10 ${q(times, .1).toFixed(0)}s  median ${q(times, .5).toFixed(0)}s  p90 ${q(times, .9).toFixed(0)}s  max ${q(times, 1).toFixed(0)}s`);
const total = inZone.reduce((a, b) => a + b, 0);
console.log('ball time ' + inZone.map((v, i) => `${ZONE_NAMES[i]}:${((100 * v) / total).toFixed(0)}%`).join('  ') + (practice ? `  boss ${practice} beaten ${wins}/${N}` : ''));
console.log('secrets found, per 100 games: ' + SECRETS.map(q => `${q.id}:${(((secrets[q.id] ?? 0) * 100) / N).toFixed(0)}`).join('  '));
console.log('ranks  ' + ranks.map((c, i) => `${RANKS[i]}:${c}`).join('  '));
console.log('per game ' + Object.entries(stats).sort().map(([k, v]) => `${k}:${(v / N).toFixed(1)}`).join('  '));
{ const all = Object.values(income).reduce((a, b) => a + b, 0); console.log('income   ' + Object.entries(income).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k}:${((100 * v) / all).toFixed(0)}%`).join('  ')); }
console.log('stuck spots', JSON.stringify(Object.entries(spots).sort((a, b) => b[1] - a[1]).slice(0, 12)));
console.log(`${(steps / 1000 / ((performance.now() - t0) / 1000)).toFixed(0)}x real time`);
if (bad || unfinished) process.exitCode = 1;
