import * as THREE from 'three';
import type { Ball } from '../physics/world';
import type { Game } from '../rules/game';
import type { CameraSetting } from '../save';
import { FLOOR_Z, LANE_WALL, MIDTOWN, PENTHOUSE, POOL, POOL_BOX, ROOF, ROOF_BOX, STREET, TABLE_L, TABLE_W, TRADING, type Zone } from '../table/layout';
import { sx, sz } from './space';

/** Where the camera looks from: how far back, how far along the table, across it, and how high the floor is. */
interface Pose { d: number; along: number; across: number; up: number }
const TILT = (49 * Math.PI) / 180;
const step = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: Pose, b: Pose, t: number): Pose => ({ d: a.d + (b.d - a.d) * t, along: a.along + (b.along - a.along) * t, across: a.across + (b.across - a.across) * t, up: a.up + (b.up - a.up) * t });

/** Follows the ball from district to district and floor to floor. */
export class Rig {
  camera = new THREE.PerspectiveCamera(27, 1, 20, 1100);
  mode: CameraSetting = 'follow';
  /** The camera's resting place this frame, before any shake. */
  base = new THREE.Vector3();
  /** Which floor is on show, and the point on the table in the middle of the picture. */
  floor = 0; focus = { x: 50, y: 40 }; wide = false;
  private poses!: Record<'trading' | 'midtown' | 'penthouse' | 'roof' | 'pool' | 'full', Pose>;
  private now: Pose | null = null; private ball = 0; private stay = 0; private pull = 0; private tour = 0;

  private place(p: Pose): void {
    const c = this.camera; c.position.set(p.across, Math.sin(TILT) * p.d + p.up, Math.cos(TILT) * p.d + p.along); c.lookAt(p.across, p.up, p.along); c.updateMatrixWorld();
  }
  /** Finds the closest camera position that shows a set of table points, given as x, y and height. */
  private fit(points: number[][], up: number, maxX = 0.99): Pose {
    const pts = points.map(p => new THREE.Vector3(sx(p[0]), p[2] + up, sz(p[1]))), v = new THREE.Vector3(), pose = { d: 0, along: 0, across: -2, up };
    let x = 0, y0 = 0, y1 = 0;
    const measure = () => { this.place(pose); x = 0; y0 = 9; y1 = -9; for (const p of pts) { v.copy(p).project(this.camera); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } };
    // At a given distance, slide along the table until the points sit in the middle of the picture.
    const centre = (d: number) => { pose.d = d; let a = -TABLE_L, b = TABLE_L; for (let i = 0; i < 24; i++) { pose.along = (a + b) / 2; measure(); if (y0 + y1 > 0) b = pose.along; else a = pose.along; } };
    let lo = 80, hi = 900;
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; centre(d); if (x <= maxX && y1 - y0 <= 1.95) hi = d; else lo = d; }
    centre(hi); return { ...pose };
  }
  resize(aspect: number): void {
    this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    const quad = (x0: number, x1: number, y0: number, y1: number, z = 3, z1 = z) => [[x0, y0, z], [x1, y0, z], [x0, y1, z1], [x1, y1, z1]], B = TABLE_L + 10;
    const trading = this.fit(quad(15, 85, -9, 93), 0), high = this.fit([...quad(13, 87, 184, 246), [13, B, 22], [87, B, 22]], 0);
    // Street level keeps one distance, so moving between districts is a plain glide.
    const mid = this.fit(quad(13, 87, 106, 206), 0);
    this.poses = {
      trading, midtown: { ...mid, d: trading.d }, penthouse: { ...high, d: Math.max(high.d, trading.d * 0.92) },
      roof: this.fit(quad(ROOF_BOX.x0 - 4, ROOF_BOX.x1 + 4, ROOF_BOX.y0 - 4, ROOF_BOX.y1 + 5, 1, 6), FLOOR_Z[ROOF]), pool: this.fit(quad(POOL_BOX.x0 - 5, POOL_BOX.x1 + 5, POOL_BOX.y0 + 6, POOL_BOX.y1 + 5, 0, 6), FLOOR_Z[POOL]),
      full: this.fit([...quad(-4, TABLE_W + 4, -11, TABLE_L + 4), [-4, B, 24], [TABLE_W + 4, B, 24]], 0, 0.975),
    };
    this.poses.full.across = 0; this.now = null;
  }
  private at(floor: number, x: number, y: number): Pose {
    const P = this.poses;
    // Lean out over the side streets, and as far as it takes for tracks that leave the table.
    const off = x - 50, a = Math.abs(off), side = Math.sign(off);
    if (floor !== STREET) { const p = floor === ROOF ? P.roof : P.pool; return { ...p, across: p.across + side * Math.max(0, a - 24) }; }
    const p = mix(mix(P.trading, P.midtown, step(y, 76, 126)), P.penthouse, step(y, 178, 214));
    return { ...p, across: p.across + side * Math.max(step(a, 24, 46) * 13 + step(a, 48, 74) * 17, a - 24) };
  }
  /** Picks the ball that needs watching: the one closest to being lost. */
  private pick(game: Game, dt: number): Ball | null {
    const w = game.world, risk = (b: Ball) => (b.inLane && b.y < 20 ? 900 : b.mode === 'held' ? 500 : b.floor === ROOF ? 260 : b.floor === POOL ? 230 : b.y);
    let best: Ball | null = null; for (const b of w.balls) if (!best || risk(b) < risk(best)) best = b;
    const cur = w.balls.find(b => b.id === this.ball); this.stay -= dt;
    // Do not flick between two balls that are about as low as each other.
    if (cur && best && cur !== best && (this.stay > 0 ? risk(best) > 45 : risk(best) > risk(cur) - 14)) best = cur;
    if (best && best.id !== this.ball) { this.ball = best.id; this.stay = 0.7; }
    return best;
  }
  /** show is a district to look at instead of the ball, such as a waking boss's. */
  follow(game: Game, dt: number, show: Zone | -1): void {
    const P = this.poses, idle = game.phase === 'attract' || game.phase === 'over', b = idle ? null : this.pick(game, dt);
    this.wide = this.mode === 'full' || idle;
    let want = P.trading, x = 50, y = 40; this.floor = 0;
    if (b) {
      x = b.x; y = b.y; this.floor = b.floor;
      if (b.mode === 'rail') {
        const r = game.world.rails[b.rail], d = r.def, t = step(b.s / r.len, 0.2, 0.8);
        this.floor = d.from === d.to ? d.from : t < 0.5 ? d.from : d.to;
        want = d.from === d.to ? this.at(d.from, x, y) : mix(this.at(d.from, x, y), this.at(d.to, x, y), t);
      } else want = this.at(b.floor, x, b.inLane && y < 60 ? 0 : y + Math.max(-20, Math.min(20, b.vy * 0.1)));
    }
    if (show >= 0 && !(b && b.zone === TRADING && b.y < 45 && b.mode === 'free')) {
      want = show === MIDTOWN ? P.midtown : show === PENTHOUSE ? P.penthouse : show === 3 ? P.roof : show === 4 ? P.pool : P.trading;
      this.floor = show === 3 ? ROOF : show === 4 ? POOL : 0; y = show === PENTHOUSE ? 220 : y;
    }
    if (this.wide) want = P.full;
    // With nobody playing, show visitors round the building.
    if (idle && this.mode === 'follow') {
      this.tour += dt; const stop = Math.floor(this.tour / 7) % 6; this.wide = stop === 0;
      want = [P.full, P.trading, P.midtown, P.roof, P.penthouse, P.pool][stop]; this.floor = [STREET, STREET, STREET, ROOF, STREET, POOL][stop];
    } else this.tour = 0;
    // A little further back while several balls are loose
    const loose = game.world.balls.filter(q => q.x < LANE_WALL).length; this.pull += ((loose > 1 && !this.wide ? 0.1 : 0) - this.pull) * (1 - Math.exp(-dt * 2));
    if (this.now === null) this.now = { ...want }; else {
      const k = 1 - Math.exp(-dt * (idle ? 1.4 : b && b.speed > 300 ? 6 : 4.2)); this.now = mix(this.now, want, k);
    }
    this.focus.x = x; this.focus.y = y;
    this.place({ ...this.now, d: this.now.d * (1 + this.pull) }); this.base.copy(this.camera.position);
  }
  /** Where the middle of the picture meets the floor, for the shadows. */
  get look(): { x: number; y: number; z: number } { const n = this.now ?? this.poses.full; return { x: n.across, y: n.up, z: n.along }; }
}
