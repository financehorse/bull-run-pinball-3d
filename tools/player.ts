import type { Game } from '../src/rules/game';
import { Rng } from '../src/rng';
import { BALL_R, FLIPPERS } from '../src/table/layout';

/** A scripted player with human-like reaction error. Used for testing and balancing. */
export class Bot {
  private rng: Rng; private hold = [0, 0]; private wait = [0, 0]; private aim = FLIPPERS.map(f => f.len * 0.6); private dodge = new Map<number, boolean>(); private charge = 0; private rest = 0;
  constructor(private game: Game, seed: number, private skill = 0.7) { this.rng = new Rng(seed); }
  step(): void {
    const g = this.game, w = g.world;
    if (g.phase === 'ready' || (g.phase === 'play' && w.ballOnPlunger())) {
      if (!g.plungerHeld) { this.rest += 0.001; if (this.rest > 0.4) { this.rest = 0; this.charge = this.rng.next(); g.setPlunger(true); } }
      else if (g.plunger >= this.charge) g.setPlunger(false);
    }
    for (const i of [0, 1] as const) {
      const f = w.flippers[i];
      if (this.hold[i] > 0) { this.hold[i] -= 0.001; if (this.hold[i] <= 0) { g.setFlipper(i, false); this.wait[i] = 0.12 + this.rng.next() * 0.15; } continue; }
      if (this.wait[i] > 0) { this.wait[i] -= 0.001; continue; }
      const press = () => { g.setFlipper(i, true); this.hold[i] = 0.12 + this.rng.next() * 0.1; };
      // Bat back margin calls, though not every time
      let busy = false;
      for (const p of g.boss.papers) {
        if (!p.live || p.back || w.flippers[p.flipper].side !== f.side || p.time - p.t > 0.2) continue;
        if (!this.dodge.has(p.id)) this.dodge.set(p.id, this.rng.next() < this.skill * 0.8);
        if (this.dodge.get(p.id)) { press(); busy = true; break; }
      }
      if (busy) continue;
      for (let k = 0; k < w.flippers.length && !busy; k++) {
        const q = w.flippers[k]; if (q.side !== f.side) continue;
        const c = Math.cos(q.angle), sn = Math.sin(q.angle), len = q.def.len;
        for (const b of w.balls) {
          if (b.mode !== 'free' || b.floor !== q.def.floor || Math.abs(b.y - q.y) > 11 || Math.abs(b.x - q.x) > 12 || b.y < q.y - 7 || b.vy > 60) continue;
          const dx = (b.x - q.x) * q.side, dy = b.y - q.y, along = dx * c + dy * sn;
          if (along < 0.5 || along > len + 0.6) continue;
          q.query(b.x, b.y);
          if (q.dist > BALL_R + 1 + Math.max(0, -b.vy) * 0.012) continue;
          if (along < this.aim[k] && b.vx * q.side > 5 && b.vy > -70) continue;
          press(); busy = true;
          this.aim[k] = len * (0.36 + this.rng.next() * 0.64 * (this.rng.next() < this.skill ? 1 : 1.25));
          break;
        }
      }
    }
  }
}
