/** Ramps, coasters, lifts and tunnels, and where a ball sits on them. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rail } from '../physics/world';
import { BALL_R, FLOOR_Z, POOL, ROOF, STREET, TABLE_W } from '../table/layout';
import { band, glow, Layer, metal, NEON, sx, sz } from './space';

/** Which way is sideways and up at every point of a track, so loops and spirals bank properly. */
export class Frame {
  side: Float32Array; up: Float32Array;
  constructor(readonly r: Rail) {
    const n = r.n, side = this.side = new Float32Array(n * 3), up = this.up = new Float32Array(n * 3), T = new THREE.Vector3(), S = new THREE.Vector3(), H = new THREE.Vector3(), U = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); T.set(r.x[b] - r.x[a], r.z[b] - r.z[a], -(r.y[b] - r.y[a])).normalize();
      const l = Math.hypot(T.x, T.z);
      H.set(-T.z, 0, T.x); if (l > 1e-4) H.multiplyScalar(1 / l); else H.set(1, 0, 0);
      if (!i) S.copy(H); else {
        S.addScaledVector(T, -S.dot(T)).normalize();
        // Ease back to level wherever the track is not steep
        if (S.dot(H) < 0) H.negate(); S.lerp(H, l > 0.75 ? 0.2 : 0).normalize();
      }
      U.crossVectors(S, T).normalize(); if (!i && U.y < 0) { S.negate(); U.negate(); }
      side.set([S.x, S.y, S.z], i * 3); up.set([U.x, U.y, U.z], i * 3);
    }
  }
  /** Centre of a ball riding at distance s, in scene coordinates. */
  ball(s: number, tunnel: boolean, out: THREE.Vector3): void {
    const r = this.r, i = Math.max(0, Math.min(r.n - 1, Math.round(s / r.step))) * 3, k = tunnel ? 0 : BALL_R;
    out.x += this.up[i] * k; out.y += (tunnel ? BALL_R : this.up[i + 1] * k); out.z += this.up[i + 2] * k;
  }
}
/** Which layer each track is drawn with. Anything that climbs from the street stays visible with it. */
const layerOf = (r: Rail): number => (r.def.from === POOL || r.def.to === POOL ? POOL : r.def.id === 'roofExit' ? ROOF : STREET);

export function buildTracks(rails: Rail[], frames: Frame[], layers: Layer[], always: THREE.Group): void {
  const steel = [0, 1, 2].map(() => [] as THREE.BufferGeometry[]), sheets = new Map<string, THREE.BufferGeometry[]>(), wires = new Map<string, THREE.BufferGeometry[]>(), legs: THREE.BufferGeometry[] = [];
  const push = (m: Map<string, THREE.BufferGeometry[]>, k: string, g: THREE.BufferGeometry) => { const a = m.get(k); if (a) a.push(g); else m.set(k, [g]); };
  rails.forEach((r, q) => {
    if (r.def.id === 'craneLift') return;
    const f = frames[q], L = layerOf(r), drop = -FLOOR_Z[L], key = `${L}:${r.def.color}`, tunnel = r.def.look === 'tunnel', coaster = r.def.look === 'coaster';
    const line = (off: number, up: number, from: number, to: number, radius: number, gap = 6) => {
      const pts: THREE.Vector3[] = [];
      for (let i = from; i < to; i += gap) pts.push(at(i, off, up)); pts.push(at(to - 1, off, up));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(20, Math.round((to - from) / 3.5)), radius, 6);
    };
    const at = (i: number, off: number, up: number) => new THREE.Vector3(sx(r.x[i]) + f.side[i * 3] * off + f.up[i * 3] * up, r.z[i] + drop + f.side[i * 3 + 1] * off + f.up[i * 3 + 1] * up, sz(r.y[i]) + f.side[i * 3 + 2] * off + f.up[i * 3 + 2] * up);
    const strip = (from: number, to: number, hw: (i: number) => number, lift: number): THREE.BufferGeometry => {
      const pos: number[] = [], idx: number[] = []; let n = 0;
      for (let i = from; ; i = Math.min(to - 1, i + 4)) {
        for (const s of [-1, 1]) { const p = at(i, s * hw(i), lift); pos.push(p.x, p.y, p.z); }
        if (n) { const a = (n - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n++;
        if (i >= to - 1) break;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    if (tunnel) {
      // A glass tube with hoops
      const pts: THREE.Vector3[] = []; for (let i = 0; i < r.n; i += 8) pts.push(new THREE.Vector3(sx(r.x[i]), r.z[i] + drop + BALL_R, sz(r.y[i])));
      const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, Math.round(r.len / 1.2), 1.75, 12);
      g.deleteAttribute('uv'); push(sheets, key, g);
      for (let d = 2.5; d < r.len - 1; d += 5) {
        const i = Math.round(d / r.step), h = new THREE.TorusGeometry(1.8, 0.14, 6, 20), t = new THREE.Vector3(r.x[Math.min(r.n - 1, i + 2)] - r.x[i], r.z[Math.min(r.n - 1, i + 2)] - r.z[i], -(r.y[Math.min(r.n - 1, i + 2)] - r.y[i])).normalize();
        h.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t)); h.translate(sx(r.x[i]), r.z[i] + drop + BALL_R, sz(r.y[i])); push(wires, key, h);
      }
      return;
    }
    const wide = (i: number) => (r.def.mouth ? 2.9 - Math.min(1, (i * r.step) / 8) * 1.5 : 1.4);
    push(sheets, key, strip(0, r.n, coaster ? i => Math.max(0.9, wide(i) - 0.4) : wide, 0.05));
    const first = Math.min(r.n - 20, Math.round((r.def.mouth ? 4.5 : 0) / r.step));
    for (const s of [-1, 1]) { push(wires, key, line(s * 1.25, coaster ? 0.15 : 0.75, first, r.n, coaster ? 0.2 : 0.16)); if (r.def.look === 'ramp' || r.def.look === 'lift') push(wires, key, line(s * 1.35, 0.12, first, r.n, 0.09)); }
    if (coaster) for (let i = first; i < r.n - 4; i += Math.round(1.7 / r.step)) { const a = at(i, -1.25, 0), b = at(i, 1.25, 0), g = new THREE.CylinderGeometry(0.09, 0.09, a.distanceTo(b), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); const m = a.add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); steel[L].push(g); }
    // Legs, only where the track runs outside the table
    for (let i = 10, last = -99; i < r.n; i++) {
      const x = r.x[i]; if ((x > -4.5 && x < TABLE_W + 4.5) || i * r.step - last < 13 || r.z[i] < 1) continue;
      last = i * r.step; const top = r.z[i] - 0.2, foot = -70, h = top - foot, out = x < 0 ? -1.6 : 1.6;
      const g = new THREE.CylinderGeometry(0.24, 0.42, h, 8); g.translate(sx(x + out), foot + h / 2, sz(r.y[i])); legs.push(g);
      const arm = new THREE.BoxGeometry(1.9, 0.25, 0.4); arm.translate(sx(x + out / 2), top, sz(r.y[i])); legs.push(arm);
    }
  });
  const nouv = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(g => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); return o; }));
  for (const [k, gs] of sheets) {
    const [L, c] = k.split(':'), color = NEON[c as 'green'];
    const m = layers[+L].add(new THREE.Mesh(nouv(gs), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.1, emissive: color, emissiveIntensity: 0.25, depthWrite: false })), false, false); m.renderOrder = 2;
  }
  for (const [k, gs] of wires) { const [L, c] = k.split(':'); layers[+L].add(new THREE.Mesh(nouv(gs), new THREE.MeshStandardMaterial({ color: 0xdfe9ee, metalness: 0.95, roughness: 0.18, emissive: NEON[c as 'green'], emissiveIntensity: 0.42 })), true, false); }
  steel.forEach((gs, L) => { if (gs.length) layers[L].add(new THREE.Mesh(nouv(gs), metal(0x9fb0b8)), true, false); });
  const m = new THREE.Mesh(nouv(legs), metal(0x55656e)); m.castShadow = false; always.add(m);
}

/** Holes in the street, so a ball can be seen going past underneath. Returns the outline of each in table coordinates. */
export function windows(rails: Rail[]): number[][][] {
  const out: number[][][] = [], cut = (id: string, a: number, b: number, hw = 1.7) => {
    const r = rails.find(q => q.def.id === id)!, i0 = Math.round(a * (r.n - 1)), i1 = Math.round(b * (r.n - 1)), L: number[][] = [], R: number[][] = [];
    for (let k = 0; k <= 12; k++) { const i = Math.round(i0 + ((i1 - i0) * k) / 12), j = Math.min(r.n - 1, i + 3), h = Math.max(0, i - 3), dx = r.x[j] - r.x[h], dy = r.y[j] - r.y[h], l = Math.hypot(dx, dy) || 1; L.push([r.x[i] - (dy / l) * hw, r.y[i] + (dx / l) * hw]); R.push([r.x[i] + (dy / l) * hw, r.y[i] - (dx / l) * hw]); }
    out.push([...L, ...R.reverse()]);
  };
  cut('subN', 0.22, 0.34); cut('subN', 0.4, 0.55); cut('subN', 0.61, 0.76); cut('slot0', 0.38, 0.62); cut('alley', 0.36, 0.56);
  return out;
}
export function buildWindows(holes: number[][][], layer: Layer): void {
  const glass: THREE.BufferGeometry[] = [], rim: THREE.BufferGeometry[] = [];
  for (const h of holes) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(h.map(p => new THREE.Vector2(p[0], p[1])))); g.rotateX(-Math.PI / 2); g.translate(sx(0), 0.03, sz(0)); glass.push(g);
    const ring = [...h, h[0]].map((p, i, a) => { const q = a[(i + 1) % (a.length - 1)], o = a[(i - 1 + a.length - 1) % (a.length - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1; return [sx(p[0]), 0.05, sz(p[1]), dy / l, dx / l]; });
    rim.push(band(ring, () => 0.17));
  }
  const m = layer.add(new THREE.Mesh(mergeGeometries(glass), new THREE.MeshStandardMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false })), false, false); m.renderOrder = 1;
  const r = glow(0x58b8ff, 0.7); r.side = THREE.DoubleSide; layer.add(new THREE.Mesh(mergeGeometries(rim), r), false, false);
}
