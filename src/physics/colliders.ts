import type { ShapeDef } from '../table/layout';

export const SEG = 0, ARC = 1, CIRCLE = 2;

/** Result of the last closest-point query. Shared to avoid creating garbage every step. */
export const hit = { x: 0, y: 0 };

export class Collider {
  type: number;
  x1: number; y1: number; x2: number; y2: number;
  r: number; R: number; a0: number; a1: number;
  e: number; mu: number; kick: number; id: string;
  oneWay: boolean; nx: number; ny: number;
  enabled: boolean; drop: boolean; moves: boolean;
  floor: number; h: number;
  lastHit = -1;
  minX: number; minY: number; maxX: number; maxY: number;
  private dx: number; private dy: number; private inv: number;

  constructor(d: ShapeDef) {
    this.type = d.kind === 'seg' ? SEG : d.kind === 'arc' ? ARC : CIRCLE;
    this.x1 = d.x1; this.y1 = d.y1; this.x2 = d.x2; this.y2 = d.y2;
    this.r = d.r; this.R = d.R; this.a0 = d.a0; this.a1 = d.a1;
    this.e = d.surf.e; this.mu = d.surf.mu; this.kick = d.kick; this.id = d.id;
    this.enabled = !d.off; this.drop = d.drop; this.moves = d.moves; this.floor = d.floor; this.h = d.h;
    this.oneWay = !!d.oneWay; this.nx = d.oneWay ? d.oneWay[0] : 0; this.ny = d.oneWay ? d.oneWay[1] : 0;
    this.dx = d.x2 - d.x1; this.dy = d.y2 - d.y1;
    this.inv = 1 / Math.max(1e-9, this.dx * this.dx + this.dy * this.dy);
    const ext = this.type === ARC ? d.R + d.r : d.r;
    const xb = this.type === SEG ? d.x2 : d.x1, yb = this.type === SEG ? d.y2 : d.y1;
    this.minX = Math.min(d.x1, xb) - ext; this.maxX = Math.max(d.x1, xb) + ext;
    this.minY = Math.min(d.y1, yb) - ext; this.maxY = Math.max(d.y1, yb) + ext;
  }

  /** Moves a circle, such as the boss, keeping its bounds right. */
  moveTo(x: number, y: number): void {
    const dx = x - this.x1, dy = y - this.y1;
    this.x1 = x; this.y1 = y; this.minX += dx; this.maxX += dx; this.minY += dy; this.maxY += dy;
  }

  /** Writes the closest point of the shape's centre line to `hit`. */
  closest(px: number, py: number): void {
    if (this.type === SEG) {
      let t = ((px - this.x1) * this.dx + (py - this.y1) * this.dy) * this.inv;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      hit.x = this.x1 + this.dx * t; hit.y = this.y1 + this.dy * t;
    } else if (this.type === CIRCLE) {
      hit.x = this.x1; hit.y = this.y1;
    } else {
      let a = Math.atan2(py - this.y1, px - this.x1);
      if (a < -Math.PI / 2) a += Math.PI * 2;
      a = a < this.a0 ? this.a0 : a > this.a1 ? this.a1 : a;
      hit.x = this.x1 + Math.cos(a) * this.R; hit.y = this.y1 + Math.sin(a) * this.R;
    }
  }
}

/** Finds the colliders near a point on one floor without looking at the whole table. */
export class Grid {
  private cells: Collider[][] = [];
  private nx: number;
  static readonly CELL = 5;
  constructor(all: Collider[], floor: number, private pad: number, w: number, private y0: number, y1: number) {
    const S = Grid.CELL, mine = all.filter(c => c.floor === floor);
    this.nx = Math.ceil(w / S) + 2; const ny = Math.ceil((y1 - y0) / S) + 2;
    for (let j = 0; j < ny; j++) for (let i = 0; i < this.nx; i++) {
      const x = (i - 1) * S, y = y0 + (j - 1) * S;
      // Moving shapes, such as bosses, are few and go in every cell.
      this.cells.push(mine.filter(c => c.moves || (c.maxX + this.pad >= x && c.minX - this.pad <= x + S && c.maxY + this.pad >= y && c.minY - this.pad <= y + S && this.near(c, x + S / 2, y + S / 2))));
    }
  }
  /** Drops shapes whose box overlaps a cell but whose outline stays clear of it, such as the arch. */
  private near(c: Collider, x: number, y: number): boolean {
    c.closest(x, y); return Math.hypot(hit.x - x, hit.y - y) <= c.r + this.pad + Grid.CELL * 0.7072;
  }
  at(x: number, y: number): Collider[] {
    const S = Grid.CELL, i = Math.max(0, Math.min(this.nx - 1, Math.floor(x / S) + 1)), j = Math.max(0, Math.min(this.cells.length / this.nx - 1, Math.floor((y - this.y0) / S) + 1));
    return this.cells[j * this.nx + i];
  }
}
