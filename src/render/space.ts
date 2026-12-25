/** Shared pieces for building the table: coordinates, materials, walls, ribbons, and the dissolve that hides a floor. */
import * as THREE from 'three';
import { FLOOR_Z, TABLE_L, TABLE_W, type ShapeDef, type Style } from '../table/layout';

const MID = TABLE_L / 2;
/** Table coordinates to scene coordinates. */
export const sx = (x: number) => x - TABLE_W / 2;
export const sz = (y: number) => MID - y;
export const NEON: Record<Style, number> = { outer: 0x2fe6c0, guide: 0x9fc7ff, green: 0x16d98a, red: 0xff3f55, gold: 0xffb428, blue: 0x3aa0ff, violet: 0x9a6bff, rubber: 0, hidden: 0 };

export const glow = (color: number | string, k: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
export const metal = (c: number, roughness = 0.34): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness });
export const plain = (c: number, roughness = 0.6): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness });
export const flat = (map: THREE.Texture): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map });

/** Things on one floor. Fading it out dissolves everything inside it, dot by dot, so nothing needs sorting. */
export class Layer {
  group = new THREE.Group();
  fade = { value: 1 };
  /** The floor's own height, so its contents can be built as if it were the ground. */
  constructor(readonly floor: number) { this.group.position.y = FLOOR_Z[floor]; }
  add<T extends THREE.Object3D>(o: T, cast = true, receive = true): T {
    o.traverse(m => { if (m instanceof THREE.Mesh) { m.castShadow = cast; m.receiveShadow = receive; } });
    this.group.add(o); return o;
  }
  /** Call once everything is in. */
  seal(): void {
    this.group.traverse(o => { if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) dissolve(m, this.fade); });
  }
  set(k: number): void { this.fade.value = k; this.group.visible = k > 0.01; }
}
/** Drops a share of the pixels, in a fine pattern, as fade falls from 1 to 0. */
export function dissolve(m: THREE.Material, fade: { value: number }): void {
  if (m.userData.fades) return;
  m.userData.fades = true;
  m.onBeforeCompile = s => {
    s.uniforms.uFade = fade;
    s.fragmentShader = 'uniform float uFade;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif (uFade < 0.995 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > uFade) discard;');
  };
  m.customProgramCacheKey = () => 'fade';
}

/** Builds a wall from its physics shape, with rounded ends that match the collision exactly. */
export function wall(s: ShapeDef, r: number, y0: number, h: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  if (s.kind === 'arc') {
    sh.absarc(s.x1, s.y1, s.R + r, s.a0, s.a1, false); sh.absarc(s.x1, s.y1, s.R - r, s.a1, s.a0, true); sh.closePath();
  } else {
    const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
    sh.absarc(s.x1, s.y1, r, a + Math.PI / 2, a + Math.PI * 1.5, false); sh.absarc(s.x2, s.y2, r, a - Math.PI / 2, a + Math.PI / 2, false); sh.closePath();
  }
  return raise(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: s.kind === 'arc' ? 96 : 6 }), y0);
}
/** Turns a drawing in table coordinates into something lying on the floor. */
export function raise(g: THREE.BufferGeometry, y0 = 0): THREE.BufferGeometry { g.rotateX(-Math.PI / 2); g.translate(-TABLE_W / 2, y0, MID); return g; }
export const shape = (pts: (readonly number[])[]): THREE.Shape => new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
export const disc = (x: number, y: number, r: number, up: number, seg = 40): THREE.BufferGeometry => { const g = new THREE.CircleGeometry(r, seg); g.rotateX(-Math.PI / 2); g.translate(sx(x), up, sz(y)); return g; };
export const hoop = (x: number, y: number, r: number, thick: number, up: number, seg = 40): THREE.BufferGeometry => { const g = new THREE.TorusGeometry(r, thick, 8, seg); g.rotateX(Math.PI / 2); g.translate(sx(x), up, sz(y)); return g; };
export const box = (x: number, y: number, z: number, w: number, d: number, h: number, turn = 0): THREE.BufferGeometry => { const g = new THREE.BoxGeometry(w, h, d); if (turn) g.rotateY(turn); g.translate(sx(x), z + h / 2, sz(y)); return g; };
export const tube = (x: number, y: number, z: number, r: number, h: number, r2 = r, seg = 12): THREE.BufferGeometry => { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(sx(x), z + h / 2, sz(y)); return g; };
/** A flat band along a path. Each point is [scene x, height, scene z, sideways x, sideways z]. The picture on it runs along its length, once every `repeat` centimetres. */
export function band(pts: number[][], hw: (i: number) => number, repeat = 0): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], uv: number[] = []; let d = 0;
  pts.forEach((p, i) => {
    if (i) { d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]); const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const s of [-1, 1]) { pos.push(p[0] + p[3] * s * hw(i), p[1], p[2] + p[4] * s * hw(i)); uv.push(repeat ? d / repeat : 0, s < 0 ? 0 : 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Merging needs every piece to be of one kind. */
export const loose = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); return o; };
