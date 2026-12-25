import {
  BALL_R, CORE_L, CORE_R, CX, DISC, FLIPPERS, FLOOR_Z, LANE_WALL, LANE_X, PLUNGER_Y, POCKETS, RAILS, ROTORS, SENSORS, SLINGS, SPINNER, shapes, STREET, TABLE_L, TABLE_W, zoneAt,
  type RailDef, type RotorDef, type Zone,
} from '../table/layout';
import { Rng } from '../rng';
import { Collider, Grid, hit } from './colliders';
import { Flipper } from './flipper';

export const DT = 1 / 1000;
export const GRAVITY = 125;
/** Pull along the slope of a track, and on a ball in the air. */
const RAIL_G = 480, FALL_G = 700;
const MAX_SPEED = 520;
const DRAG = 0.07;
/** The ball never moves further than this between collision checks, so it cannot skip through a wall. */
const MAX_MOVE = 0.3;
const DIAM = BALL_R * 2;
/** How far the ball sinks into a pocket. */
const SINK = 0.5;

export interface WorldEvent { id: string; x: number; y: number; z: number; v: number; ball: number }

export class Ball {
  /** z is measured from the street, whichever floor the ball is on. */
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  px = 0; py = 0; pz = 0;
  floor: number = STREET;
  mode: 'free' | 'rail' | 'held' = 'free';
  rail = -1; s = 0; vs = 0; off = 0;
  heldFor = 0; pocket = -1; pocketCooldown = 0;
  /** Sensors the ball is touching. */
  inside = new Uint8Array(SENSORS.length);
  entered = false;
  stillFor = 0; ax = 0; ay = 0; rescues = 0;
  constructor(public id: number) {}
  get speed(): number { return this.mode === 'rail' ? Math.abs(this.vs) : Math.hypot(this.vx, this.vy); }
  /** Off the ground, either thrown by a ramp or dropping off the end of one. */
  get air(): boolean { return this.mode === 'free' && this.z > FLOOR_Z[this.floor] + 0.01; }
  get zone(): Zone { return zoneAt(this.floor, this.x, this.y); }
  /** Still on the plunger or on its way up the lane. */
  get inLane(): boolean { return this.floor === STREET && this.x > LANE_WALL; }
}

/** Free-turning blades. A ball pushes them round, and they push back. */
export class Rotor {
  angle = 0.4; omega: number; private acc = 0;
  constructor(readonly def: RotorDef) { this.omega = def.drive; }
  /** Returns true each time it turns by the gap between two blades. */
  step(dt: number): boolean {
    // Near a standstill the motor pushes hard, so a ball balanced between two blades is always tipped off.
    const d = this.omega * dt; this.angle += d; this.omega += (this.def.drive - this.omega) * (Math.abs(this.omega) < 1 ? 14 : 0.8) * dt;
    if (Math.abs(this.omega) < 1.5) { this.acc = 0; return false; }
    this.acc += Math.abs(d);
    const gap = (Math.PI * 2) / this.def.blades;
    if (this.acc < gap) return false;
    this.acc -= gap; return true;
  }
}

/** A ramp and its return wire, sampled evenly so a ball can ride it as one smooth line. */
export class Rail {
  n: number; len: number; step: number;
  x: Float64Array; y: Float64Array; z: Float64Array;
  /** Where the ball counts as having made the shot. */
  made: number;
  constructor(public def: RailDef) {
    const P = def.pts, dense: number[][] = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < 40; k++) {
        const t = k / 40, t2 = t * t, t3 = t2 * t;
        dense.push([0, 1, 2].map(j =>
          0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    dense.push([...P[P.length - 1]]);
    const cum = [0];
    for (let i = 1; i < dense.length; i++)
      cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1], dense[i][2] - dense[i - 1][2]));
    this.len = cum[cum.length - 1];
    this.made = this.len * (def.fly ? 0.9 : 0.42);
    this.n = Math.max(400, Math.round(this.len * 4)); this.step = this.len / (this.n - 1);
    this.x = new Float64Array(this.n); this.y = new Float64Array(this.n); this.z = new Float64Array(this.n);
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const d = i * this.step;
      while (j < cum.length - 2 && cum[j + 1] < d) j++;
      const f = Math.min(1, (d - cum[j]) / (cum[j + 1] - cum[j] || 1));
      this.x[i] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f;
      this.y[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f;
      this.z[i] = dense[j][2] + (dense[j + 1][2] - dense[j][2]) * f;
    }
  }
  at(a: Float64Array, s: number): number {
    const u = Math.max(0, Math.min(this.n - 1.0001, s / this.step)), i = u | 0;
    return a[i] + (a[i + 1] - a[i]) * (u - i);
  }
  slope(a: Float64Array, s: number): number {
    const i = Math.max(0, Math.min(this.n - 2, (s / this.step) | 0));
    return (a[i + 1] - a[i]) / this.step;
  }
}

export class World {
  time = 0;
  balls: Ball[] = [];
  colliders = shapes.map(s => new Collider(s));
  byId = new Map<string, Collider>();
  private grids = FLOOR_Z.map((_, f) => new Grid(this.colliders, f, BALL_R + 0.4, TABLE_W, -10, TABLE_L));
  flippers = FLIPPERS.map(f => new Flipper(f));
  rotors = ROTORS.map(r => new Rotor(r));
  rails = RAILS.map(r => new Rail(r));
  events: WorldEvent[] = [];
  spinner = { angle: 0, omega: 0, acc: 0 };
  /** The volatility disc. The rules set its target speed. */
  disc = { angle: 0, omega: 0, target: 0, ride: 0 };
  /** Set by the rules: which outlanes return the ball instead of losing it. */
  kickback = { L: false, R: false };
  rng: Rng;
  /** Counts every time a safety net had to step in, for the automated tests. */
  rescues = { nudged: 0, relaunched: 0, escaped: 0 };
  private nextId = 1;

  constructor(seed = 1) {
    this.rng = new Rng(seed);
    for (const c of this.colliders) if (c.id) this.byId.set(c.id, c);
  }

  private emit(id: string, b: Ball, v = b.speed): void { this.events.push({ id, x: b.x, y: b.y, z: b.z, v, ball: b.id }); }

  addBall(x: number, y: number, vx = 0, vy = 0, floor: number = STREET): Ball {
    const b = new Ball(this.nextId++); b.floor = floor; b.z = b.pz = FLOOR_Z[floor];
    b.x = b.px = b.ax = x; b.y = b.py = b.ay = y; b.vx = vx; b.vy = vy;
    this.balls.push(b);
    return b;
  }
  laneBusy(): boolean { return this.balls.some(b => b.inLane && b.y < 30); }
  addBallAtPlunger(): Ball { return this.addBall(LANE_X, PLUNGER_Y + BALL_R + 0.02); }
  ballOnPlunger(): Ball | null {
    for (const b of this.balls) if (b.mode === 'free' && b.inLane && b.y < PLUNGER_Y + BALL_R + 1.2 && Math.abs(b.vy) < 20) return b;
    return null;
  }
  /**
   * Launch with power 0..1. Most of the meter covers the narrow band of speeds that
   * drops the ball over the B-U-L-L lanes, so the skill shot can really be aimed.
   */
  launch(power: number): boolean {
    const b = this.ballOnPlunger();
    if (!b) return false;
    b.vy = launchSpeed(power); b.vx = 0;
    this.emit('plunge', b, b.vy);
    return true;
  }
  nudge(dx: number, dy: number): void {
    for (const b of this.balls) if (b.mode === 'free' && !b.inLane) { b.vx += dx; b.vy += dy; b.stillFor = 0; }
  }
  /** Kicks out every ball held in one pocket, or in all of them. */
  releaseHeld(id = ''): void {
    for (const b of this.balls) if (b.mode === 'held' && (!id || POCKETS[b.pocket].id === id)) {
      const p = POCKETS[b.pocket], side = this.rng.next() < 0.5 ? 1 : -1, k = p.spread * (0.86 + this.rng.next() * 0.28);
      b.mode = 'free'; b.pocketCooldown = 1; b.heldFor = 0; b.pocket = -1;
      const l = Math.hypot(p.kx, p.ky);
      b.vx = p.kx + side * k * (-p.ky / l); b.vy = p.ky + side * k * (p.kx / l);
      this.emit(p.id + 'Kick', b, 90);
    }
  }
  /** Adds a ball already sitting in a pocket. */
  addHeld(pocket: string): Ball {
    const i = POCKETS.findIndex(p => p.id === pocket), p = POCKETS[i], b = this.addBall(p.x, p.y, 0, 0, p.floor);
    b.mode = 'held'; b.pocket = i; return b;
  }
  /** Sends a ball held in a pocket down a track instead of kicking it back out. */
  sendHeld(pocket: string, rail: string): boolean {
    const r = this.railIndex(rail); let sent = false;
    for (const b of this.balls) if (b.mode === 'held' && POCKETS[b.pocket].id === pocket) { b.pocket = -1; b.heldFor = 0; b.pocketCooldown = 1; this.board(b, r, 40, 0); sent = true; }
    return sent;
  }
  /** Puts one ball on a track that has no entrance of its own. */
  sendBall(ball: number, rail: string): void { const b = this.balls.find(q => q.id === ball); if (b && b.mode === 'free') this.board(b, this.railIndex(rail), 60, 0); }
  railIndex(id: string): number { return this.rails.findIndex(r => r.def.id === id); }
  setEnabled(prefix: string, on: boolean): void { for (const c of this.colliders) if (c.id.startsWith(prefix)) c.enabled = on; }
  resetTargets(prefix: string): boolean {
    for (const c of this.colliders) if (!c.enabled && c.id.startsWith(prefix))
      for (const b of this.balls) {
        c.closest(b.x, b.y);
        if (b.mode === 'free' && b.floor === c.floor && Math.hypot(b.x - hit.x, b.y - hit.y) < DIAM) return false;
      }
    for (const c of this.colliders) if (c.id.startsWith(prefix)) c.enabled = true;
    return true;
  }
  clearBalls(): void { this.balls.length = 0; }

  step(): void {
    this.time += DT;
    for (const f of this.flippers) f.step(DT);
    this.stepSpinner();
    for (const r of this.rotors) if (r.step(DT)) this.events.push({ id: r.def.id, x: r.def.x, y: r.def.y, z: FLOOR_Z[r.def.floor], v: Math.abs(r.omega) * 20, ball: 0 });
    this.disc.omega += (this.disc.target - this.disc.omega) * 1.5 * DT; this.disc.angle += this.disc.omega * DT;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.px = b.x; b.py = b.y; b.pz = b.z;
      if (b.pocketCooldown > 0) b.pocketCooldown -= DT;
      if (b.mode === 'rail') this.stepRail(b);
      else if (b.mode === 'held') {
        const p = POCKETS[b.pocket];
        b.x += (p.x - b.x) * 0.02; b.y += (p.y - b.y) * 0.02; b.z += (FLOOR_Z[b.floor] - SINK - b.z) * 0.02;
        b.heldFor += DT;
        if (b.heldFor > 8) this.releaseHeld(p.id);
      } else this.stepFree(b);
      this.safety(b, i);
    }
    this.ballBall();
  }

  private stepSpinner(): void {
    const s = this.spinner;
    if (s.omega === 0) return;
    const d = s.omega * DT;
    s.angle += d; s.acc += Math.abs(d);
    s.omega -= s.omega * 0.9 * DT;
    if (Math.abs(s.omega) < 2.2) { s.omega = 0; s.acc = 0; s.angle = Math.round(s.angle / Math.PI) * Math.PI; return; }
    if (s.acc >= Math.PI) {
      s.acc -= Math.PI;
      this.events.push({ id: 'spin', x: SPINNER.x, y: SPINNER.y, z: 0, v: Math.abs(s.omega), ball: 0 });
    }
  }

  private stepFree(b: Ball): void {
    const ground = FLOOR_Z[b.floor];
    if (b.z !== ground || b.vz !== 0) {
      b.vz -= FALL_G * DT; b.z += b.vz * DT;
      if (b.z <= ground) { if (b.vz < -60) this.emit('land', b, -b.vz); b.z = ground; b.vz = b.vz < -30 ? -b.vz * 0.3 : 0; }
    }
    b.vy -= GRAVITY * DT;
    const k = 1 - DRAG * DT;
    b.vx *= k; b.vy *= k;
    let sp = Math.hypot(b.vx, b.vy);
    if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; sp = MAX_SPEED; }
    const n = Math.max(1, Math.ceil((sp * DT) / MAX_MOVE)), h = DT / n;
    for (let i = 0; i < n; i++) {
      const ox = b.x, oy = b.y;
      b.x += b.vx * h; b.y += b.vy * h;
      this.collide(b);
      this.collide(b);
      if (this.tryRail(b, ox, oy)) return;
    }
    if (b.z > ground + 2) return;
    this.sensors(b);
    if (b.pocketCooldown <= 0) for (let i = 0; i < POCKETS.length; i++) {
      const p = POCKETS[i];
      if (p.floor !== b.floor || Math.abs(b.x - p.x) > p.hw || Math.abs(b.y - p.y) > p.hw || b.speed > 420) continue;
      const v = b.speed;
      b.mode = 'held'; b.pocket = i; b.vx = b.vy = 0; b.heldFor = 0;
      this.emit(p.id, b, v);
      return;
    }
    // Volatility disc: drags the ball round with it
    const d = this.disc;
    if (b.floor === STREET && Math.abs(d.omega) > 1) {
      const rx = b.x - DISC.x, ry = b.y - DISC.y;
      if (rx * rx + ry * ry < DISC.r * DISC.r) {
        b.vx += (-d.omega * ry - b.vx) * 3.5 * DT; b.vy += (d.omega * rx - b.vy) * 3.5 * DT;
        if ((d.ride += DT) > 0.1) { d.ride = 0; this.emit('disc', b); }
      }
    }
  }

  private collide(b: Ball): void {
    const cs = this.grids[b.floor].at(b.x, b.y), up = b.z - FLOOR_Z[b.floor];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (!c.enabled || up > c.h || b.x < c.minX - BALL_R || b.x > c.maxX + BALL_R || b.y < c.minY - BALL_R || b.y > c.maxY + BALL_R) continue;
      c.closest(b.x, b.y);
      let nx = b.x - hit.x, ny = b.y - hit.y;
      const d = Math.hypot(nx, ny), sum = c.r + BALL_R;
      if (d >= sum || d < 1e-9) continue;
      nx /= d; ny /= d;
      if (c.oneWay && (nx * c.nx + ny * c.ny <= 0 || b.vx * c.nx + b.vy * c.ny >= 0)) continue;
      b.x += nx * (sum - d); b.y += ny * (sum - d);
      const vn = b.vx * nx + b.vy * ny;
      if (vn >= 0) continue;
      const hitV = -vn;
      this.bounce(b, nx, ny, vn, 0, 0, c.e, c.mu);
      this.onHit(b, c, nx, ny, hitV);
    }
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i];
      if (f.def.floor !== b.floor || up > 2.6 || Math.abs(b.x - f.x) > 11 || Math.abs(b.y - f.y) > 11) continue;
      f.query(b.x, b.y);
      const pen = BALL_R - f.dist;
      if (pen <= 0) continue;
      const nx = f.nx, ny = f.ny;
      const cx = b.x - nx * BALL_R, cy = b.y - ny * BALL_R;
      const sx = f.velX(cy), sy = f.velY(cx);
      b.x += nx * pen; b.y += ny * pen;
      const vn = (b.vx - sx) * nx + (b.vy - sy) * ny;
      if (vn >= 0) continue;
      this.bounce(b, nx, ny, vn, sx, sy, 0.62, 0.16);
      if (-vn > 30) this.emit('flipperHit', b, -vn);
    }
    for (const r of this.rotors) if (r.def.floor === b.floor && up < 3 && Math.abs(b.x - r.def.x) < 8 && Math.abs(b.y - r.def.y) < 8) this.hitRotor(b, r);
  }
  private hitRotor(b: Ball, r: Rotor): void {
    const { x, y, len, blades, ease } = r.def, rx = b.x - x, ry = b.y - y;
    for (let i = 0; i < blades; i++) {
      const a = r.angle + (i * Math.PI * 2) / blades, c = Math.cos(a), s = Math.sin(a);
      const t = Math.max(0, Math.min(len, rx * c + ry * s));
      let nx = rx - c * t, ny = ry - s * t; const d = Math.hypot(nx, ny), pen = 0.3 + BALL_R - d;
      if (pen <= 0 || d < 1e-9) continue;
      nx /= d; ny /= d;
      // Speed of the blade where they touch, and how hard it is to push there
      const cx = c * t, cy = s * t, lever = cx * ny - cy * nx, m = 1 / 60;
      b.x += nx * pen; b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny - r.omega * lever;
      if (vn >= 0) continue;
      const j = (-vn * 1.35) / (1 + lever * lever * m * ease);
      b.vx += j * nx; b.vy += j * ny; r.omega = Math.max(-26, Math.min(26, r.omega - j * lever * m * ease));
      if (-vn > 45) this.emit('blade', b, -vn);
    }
  }

  private bounce(b: Ball, nx: number, ny: number, vn: number, sx: number, sy: number, e: number, mu: number): void {
    const imp = -vn;
    // Hard hits are deader than soft ones, and very soft ones do not bounce at all, so balls settle and can be trapped.
    const ee = imp < 9 ? 0 : e / (1 + imp * 0.0016);
    b.vx += (1 + ee) * imp * nx; b.vy += (1 + ee) * imp * ny;
    const tx = -ny, ty = nx;
    const vt = (b.vx - sx) * tx + (b.vy - sy) * ty;
    // A ball at rest rolls freely, so it cannot balance on top of a post.
    const max = imp < 1.5 && sx === 0 && sy === 0 ? 0 : mu * (1 + ee) * imp, want = vt * (2 / 7);
    const j = want > max ? max : want < -max ? -max : want;
    b.vx -= j * tx; b.vy -= j * ty;
  }

  private onHit(b: Ball, c: Collider, nx: number, ny: number, v: number): void {
    if (!c.id) { if (v > 45 && this.time - c.lastHit > 0.06) { c.lastHit = this.time; this.emit('wall', b, v); } return; }
    if (c.oneWay) return;
    if (c.kick > 0) {
      const sling = c.id.startsWith('sling');
      if (sling) {
        // Only the rubber face kicks, and only on a real hit.
        const s = SLINGS[c.id === 'slingL' ? 0 : 1].pts, a = s[0], z = s[2];
        const t = ((b.x - a[0]) * (z[0] - a[0]) + (b.y - a[1]) * (z[1] - a[1])) / ((z[0] - a[0]) ** 2 + (z[1] - a[1]) ** 2);
        if (v < 22 || t < 0.08 || t > 0.92) return;
      }
      const out = b.vx * nx + b.vy * ny, add = Math.max(0, c.kick - out);
      b.vx += nx * add; b.vy += ny * add;
      const w = (this.rng.next() - 0.5) * 16;
      b.vx += -ny * w; b.vy += nx * w;
      if (this.time - c.lastHit > 0.05) { c.lastHit = this.time; this.emit(c.id, b, Math.max(v, 60)); }
      return;
    }
    if (v < 14 || this.time - c.lastHit < 0.12) return;
    c.lastHit = this.time;
    if (c.drop) c.enabled = false;
    this.emit(c.id, b, v);
  }

  private tryRail(b: Ball, ox: number, oy: number): boolean {
    if (b.z > FLOOR_Z[b.floor] + 1.5) return false;
    for (let i = 0; i < this.rails.length; i++) {
      const d = this.rails[i].def, m = d.mouth;
      if (!m || d.from !== b.floor || Math.abs(b.x - m.x) > m.hw + 1.3 || Math.abs(b.y - m.y) > m.hw + 1.3) continue;
      const now = (b.x - m.x) * m.dx + (b.y - m.y) * m.dy;
      const was = (ox - m.x) * m.dx + (oy - m.y) * m.dy;
      if (was >= 0 || now < 0) continue;
      const lat = (b.x - m.x) * m.dy - (b.y - m.y) * m.dx;
      if (Math.abs(lat) > m.hw) continue;
      this.board(b, i, Math.max(b.vx * m.dx + b.vy * m.dy, b.speed * 0.93), lat, now);
      return true;
    }
    return false;
  }
  private board(b: Ball, i: number, v: number, lat: number, s = 0): void {
    const d = this.rails[i].def;
    b.mode = 'rail'; b.rail = i; b.s = s; b.vs = v; b.off = lat; b.vz = 0; b.stillFor = 0;
    this.emit(d.id + 'Enter', b, v);
    this.placeOnRail(b);
  }
  private placeOnRail(b: Ball): void {
    const r = this.rails[b.rail], m = r.def.mouth;
    const f = Math.max(0, 1 - b.s / Math.min(9, r.len * 0.6)), k = b.off * f * f * (3 - 2 * f);
    b.x = r.at(r.x, b.s) + (m ? m.dy : 0) * k; b.y = r.at(r.y, b.s) - (m ? m.dx : 0) * k; b.z = r.at(r.z, b.s);
  }
  private stepRail(b: Ball): void {
    const r = this.rails[b.rail], d = r.def, m = d.mouth;
    if (d.power) b.vs += (d.power - b.vs) * 6 * DT;
    else {
      b.vs += (-GRAVITY * d.tilt * r.slope(r.y, b.s) - RAIL_G * r.slope(r.z, b.s)) * d.g * DT;
      b.vs -= b.vs * 0.35 * d.g * DT;
      if (b.vs > MAX_SPEED) b.vs = MAX_SPEED;
    }
    b.s += b.vs * DT;
    if (b.s <= 0) {
      b.s = 0; this.placeOnRail(b);
      if (!m) { b.vs = 10; return; }
      b.mode = 'free'; b.floor = d.from; b.z = FLOOR_Z[d.from]; b.vz = 0;
      const v = Math.min(-5, b.vs);
      b.vx = m.dx * v; b.vy = m.dy * v;
      b.x += m.dx * -0.02; b.y += m.dy * -0.02;
      return;
    }
    if (b.s > r.made && b.s - b.vs * DT <= r.made) this.emit(d.id, b);
    if (b.s >= r.len) {
      b.s = r.len; this.placeOnRail(b);
      b.mode = 'free'; b.floor = d.to; b.pocketCooldown = Math.max(b.pocketCooldown, 0.15);
      if (d.fly) {
        // Leaves at full speed, still climbing
        const flat = Math.hypot(r.slope(r.x, r.len), r.slope(r.y, r.len));
        b.vx = d.out.dx * b.vs * flat; b.vy = d.out.dy * b.vs * flat; b.vz = r.slope(r.z, r.len) * b.vs;
        this.emit('takeoff', b, b.vs);
        return;
      }
      const v = Math.max(d.out.min, Math.min(d.out.max, b.vs));
      b.vz = 0; b.vx = d.out.dx * v; b.vy = d.out.dy * v;
      this.emit('railDrop', b, v);
      return;
    }
    this.placeOnRail(b);
  }

  private sensors(b: Ball): void {
    for (let i = 0; i < SENSORS.length; i++) {
      const s = SENSORS[i];
      if (s.floor !== b.floor || Math.abs(b.x - s.x) >= s.hw || Math.abs(b.y - s.y) >= s.hh) { b.inside[i] = 0; continue; }
      if (b.inside[i]) continue;
      b.inside[i] = 1;
      if (s.dir !== 0 && Math.sign(b.vy) !== s.dir) continue;
      if (s.id === 'spinner') { this.spinner.omega = b.vy * 0.2; continue; }
      if (s.id === 'outlaneL' || s.id === 'outlaneR') {
        const side = s.id === 'outlaneL' ? 'L' : 'R';
        if (this.kickback[side]) {
          this.kickback[side] = false;
          b.vx = side === 'L' ? 5 : -9; b.vy = 225;
          this.emit('bailout' + side, b, 225);
          continue;
        }
      }
      this.emit(s.id, b);
    }
    if (!b.entered && !b.inLane && b.x < LANE_WALL - 1 && b.y > 5) { b.entered = true; this.emit('entered', b); }
  }

  private ballBall(): void {
    const B = this.balls;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j];
      if (a.mode === 'rail' && b.mode === 'rail') {
        if (a.rail !== b.rail) continue;
        const ds = b.s - a.s, gap = DIAM - Math.abs(ds);
        if (gap <= 0) continue;
        const sg = ds >= 0 ? 1 : -1;
        a.s = Math.max(0.001, a.s - sg * gap * 0.5); b.s = Math.max(0.001, b.s + sg * gap * 0.5);
        if ((b.vs - a.vs) * sg < 0) { const t = a.vs; a.vs = b.vs; b.vs = t; }
        continue;
      }
      if (a.mode !== 'free' || b.mode !== 'free' || Math.abs(a.z - b.z) > DIAM) continue;
      let nx = b.x - a.x, ny = b.y - a.y;
      const d = Math.hypot(nx, ny);
      if (d >= DIAM) continue;
      if (d < 1e-6) { nx = 0; ny = 1; } else { nx /= d; ny /= d; }
      const push = (DIAM - d) * 0.5;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv >= 0) continue;
      const jn = -rv * 0.5 * 1.86;
      a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
      if (-rv > 30) this.emit('ballHit', a, -rv);
    }
  }

  private safety(b: Ball, index: number): void {
    const bad = !Number.isFinite(b.x + b.y + b.z + b.vx + b.vy + b.vs);
    if (bad || (b.mode === 'free' && (b.x < -1 || b.x > TABLE_W + 1 || b.y > TABLE_L + 1 || (b.inLane && b.y < 4) || (b.floor !== STREET && b.y < 0)))) {
      this.rescues.escaped++;
      this.toPlunger(b);
      return;
    }
    if (b.floor === STREET && b.y < -2 && b.mode === 'free') {
      this.balls.splice(index, 1);
      this.emit('drain', b);
      return;
    }
    if (b.mode !== 'free') { b.stillFor = 0; b.ax = b.x; b.ay = b.y; return; }
    if (Math.abs(b.x - b.ax) + Math.abs(b.y - b.ay) > 1.5) { b.ax = b.x; b.ay = b.y; b.stillFor = 0; return; }
    // Waiting on the plunger or cradled on a raised flipper is normal, not stuck.
    if (b.inLane && b.y < 12) { b.stillFor = 0; return; }
    if (this.flippers.some(f => f.pressed && f.def.floor === b.floor && Math.abs(b.x - f.x) < 12 && b.y > f.y - 6 && b.y < f.y + 9)) { b.stillFor = 0; return; }
    b.stillFor += DT;
    if (b.stillFor > 1.6) {
      b.stillFor = 0;
      if (++b.rescues > 3) { this.rescues.relaunched++; this.toPlunger(b); }
      else {
        this.rescues.nudged++;
        const k = b.rescues; // gentle first, firmer each time
        b.vx += (b.x < CORE_L ? (k % 2 ? 1 : -1) : b.x > CORE_R ? (k % 2 ? -1 : 1) : b.x < CX ? 1 : -1) * (14 + this.rng.next() * 12) * k; b.vy += (12 + this.rng.next() * 14) * k;
      }
    }
  }
  private toPlunger(b: Ball): void {
    const y = PLUNGER_Y + BALL_R + 0.02;
    b.mode = 'free'; b.x = b.px = b.ax = LANE_X; b.y = b.py = b.ay = y; b.z = b.pz = 0; b.floor = STREET;
    b.vx = b.vy = b.vz = b.vs = 0; b.stillFor = 0; b.rescues = 0; b.inside.fill(0); b.pocket = -1; b.entered = false;
    this.emit('rescued', b, 0);
  }
}

export function launchSpeed(p: number): number {
  p = Math.max(0, Math.min(1, p));
  return p < 0.15 ? 130 + (p / 0.15) * 128 : p < 0.85 ? 258.6 + ((p - 0.15) / 0.7) * 6 : 266 + ((p - 0.85) / 0.15) * 90;
}
