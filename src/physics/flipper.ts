import type { FlipperDef } from '../table/layout';

const ACCEL = 4600, MAX_DOWN = 20;

/**
 * A flipper is a tapered capsule driven by a solenoid model: it accelerates hard,
 * tops out, and stops dead at the end of its stroke. Its real surface speed is what
 * moves the ball, so late and early hits aim differently, as on a real table.
 */
export class Flipper {
  readonly x: number; readonly y: number;
  /** 1 for flippers on the left, -1 for those on the right (mirrored). */
  readonly side: 1 | -1;
  angle: number;
  prevAngle: number;
  omega = 0;
  pressed = false;
  /** Seconds left frozen by a margin call. */
  frozen = 0;
  private a: number; private b: number;
  // Contact output
  dist = 0; nx = 0; ny = 0;

  constructor(readonly def: FlipperDef) {
    this.x = def.x; this.y = def.y; this.side = def.side; this.angle = this.prevAngle = def.rest;
    this.b = (def.r1 - def.r2) / def.len; this.a = Math.sqrt(1 - this.b * this.b);
  }

  step(dt: number): void {
    this.prevAngle = this.angle;
    if (this.frozen > 0) this.frozen -= dt;
    if (this.pressed && this.frozen <= 0) this.omega = Math.min(this.def.maxUp, Math.max(0, this.omega) + ACCEL * dt);
    else this.omega = Math.max(-MAX_DOWN, Math.min(0, this.omega) - ACCEL * 0.4 * dt);
    this.angle += this.omega * dt;
    if (this.angle >= this.def.up) { this.angle = this.def.up; if (this.omega > 0) this.omega = 0; }
    if (this.angle <= this.def.rest) { this.angle = this.def.rest; if (this.omega < 0) this.omega = 0; }
  }

  /** Signed distance from a point to the flipper surface, plus the outward normal. */
  query(px: number, py: number): void {
    const s = this.side, c = Math.cos(this.angle), sn = Math.sin(this.angle);
    const rx = (px - this.x) * s, ry = py - this.y;
    const along = rx * c + ry * sn;
    const across = -rx * sn + ry * c;
    const sign = across < 0 ? -1 : 1, q = across * sign;
    const k = -this.b * q + this.a * along;
    let la: number, lq: number;
    if (k < 0) {
      const d = Math.hypot(q, along) || 1e-9;
      this.dist = d - this.def.r1; la = along / d; lq = q / d;
    } else if (k > this.a * this.def.len) {
      const d = Math.hypot(q, along - this.def.len) || 1e-9;
      this.dist = d - this.def.r2; la = (along - this.def.len) / d; lq = q / d;
    } else {
      this.dist = this.a * q + this.b * along - this.def.r1; la = this.b; lq = this.a;
    }
    lq *= sign;
    this.nx = (la * c - lq * sn) * s;
    this.ny = la * sn + lq * c;
  }

  /** Surface velocity at a world point. */
  velX(py: number): number { return -this.omega * this.side * (py - this.y); }
  velY(px: number): number { return this.omega * this.side * (px - this.x); }
}
