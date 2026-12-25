import * as THREE from 'three';
import type { Boss } from '../rules/boss';
import { BOSSES, WINDUP } from '../rules/boss';

/** The bear in his suit. One model, dressed and coloured differently for each fight. */
export class Bear {
  group = new THREE.Group();
  private body = new THREE.Group(); private head = new THREE.Group(); private arms: THREE.Group[] = []; private jaw!: THREE.Mesh;
  private fur = mat(0x8a5a34, 0.85); private snoutM = mat(0xc79a6b, 0.8); private suit = mat(0x1b2740, 0.6);
  private tie = mat(0xff3f55, 0.5, 0.5); private eye = mat(0xffbe3d, 0.3, 2.5);
  private hats: THREE.Group[] = []; private stars = new THREE.Group(); private kind = -1;
  private flashM = [this.fur, this.snoutM, this.suit];

  constructor() {
    const white = mat(0xf2f5f7, 0.6), black = mat(0x0b0d10, 0.35), claw = mat(0xf4ead2, 0.4), gold = new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: 1, roughness: 0.25, emissive: 0x6b4300, emissiveIntensity: 0.6 });
    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
    const ball = (r: number) => new THREE.SphereGeometry(r, 28, 20);
    // Suit, shirt front, lapels and tie. The front is tilted up so it reads from the player's side.
    add(this.body, ball(3.5), this.suit, 0, 3.4, 0).scale.set(1.04, 1.16, 0.88);
    const front = new THREE.Group(); front.position.set(0, 5.1, 2.42); front.rotation.x = -0.5; this.body.add(front);
    const flat = (pts: number[][], m: THREE.Material, z: number, d = 0.12) => { const o = add(front, new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: false }), m, 0, 0, z); return o; };
    flat([[-1.5, 1.7], [1.5, 1.7], [0, -2.6]], white, 0.42);
    for (const s of [1, -1]) flat([[s * 1.5, 1.8], [s * 2.4, 1.1], [s * 1.7, 0.4], [s * 0.05, -2.7]], this.suit, 0.5, 0.16);
    flat([[-0.34, 1.5], [0.34, 1.5], [0.22, 0.95], [0.5, -1.3], [0, -2], [-0.5, -1.3], [-0.22, 0.95]], this.tie, 0.6, 0.22);
    // Head
    this.head.position.set(0, 7.9, 0.5); this.body.add(this.head);
    add(this.head, ball(2.35), this.fur).scale.set(1.08, 0.98, 0.98);
    for (const s of [1, -1]) {
      add(this.head, ball(0.82), this.fur, s * 1.75, 1.75, -0.1); add(this.head, ball(0.48), this.snoutM, s * 1.75, 1.85, 0.42);
      add(this.head, ball(0.4), this.eye, s * 0.92, 0.72, 1.98);
      const brow = add(this.head, new THREE.BoxGeometry(1.25, 0.32, 0.45), black, s * 0.98, 1.24, 2.05); brow.rotation.z = s * 0.42;
    }
    add(this.head, ball(1.15), this.snoutM, 0, -0.35, 1.9).scale.set(1.1, 0.8, 1); add(this.head, ball(0.44), black, 0, 0.22, 2.95).scale.set(1.25, 0.85, 0.8);
    this.jaw = add(this.head, new THREE.BoxGeometry(1.3, 0.3, 1), black, 0, -1.05, 2.15);
    for (const x of [-0.42, 0.42]) { const t = add(this.head, new THREE.ConeGeometry(0.15, 0.5, 8), claw, x, -0.98, 2.8); t.rotation.x = Math.PI; }
    // Arms swing from the shoulder
    for (const s of [1, -1]) {
      const a = new THREE.Group(); a.position.set(s * 3.1, 5.7, 0.3); this.body.add(a); this.arms.push(a);
      add(a, new THREE.CapsuleGeometry(1.05, 2.6, 6, 16), this.suit, 0, -1.7, 0); add(a, new THREE.CylinderGeometry(1.02, 1.02, 0.4, 18), white, 0, -3.3, 0); add(a, ball(1.22), this.fur, 0, -4.1, 0.1);
      for (let i = 0; i < 4; i++) { const c = add(a, new THREE.ConeGeometry(0.17, 0.95, 8), claw, -0.66 + i * 0.44, -5, 0.6); c.rotation.x = Math.PI - 0.5; }
    }
    // Headgear: a party-shop bowler, a top hat with monocle, a crown
    const cap = new THREE.Group(), top = new THREE.Group(), crown = new THREE.Group();
    add(cap, new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x16d98a, 0.5, 0.15), 0, 2, 0); add(cap, new THREE.CylinderGeometry(1.5, 1.7, 0.16, 24), mat(0x0f9a62, 0.5), 0, 2, 0.35);
    add(top, new THREE.CylinderGeometry(1.35, 1.2, 2.3, 28), black, 0, 3.3, 0); add(top, new THREE.CylinderGeometry(2.1, 2.1, 0.18, 32), black, 0, 2.15, 0); add(top, new THREE.CylinderGeometry(1.27, 1.25, 0.45, 28), mat(0x58b8ff, 0.4, 0.8), 0, 2.5, 0);
    add(top, new THREE.TorusGeometry(0.62, 0.1, 8, 28), gold, 0.92, 0.72, 2.3);
    add(crown, new THREE.CylinderGeometry(1.55, 1.4, 0.8, 24, 1, true), gold, 0, 2.35, 0); (crown.children[0] as THREE.Mesh).material = gold.clone(); ((crown.children[0] as THREE.Mesh).material as THREE.Material).side = THREE.DoubleSide;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; add(crown, new THREE.ConeGeometry(0.32, 1.1, 10), gold, Math.sin(a) * 1.45, 3.1, Math.cos(a) * 1.45); add(crown, ball(0.16), mat(0xff2440, 0.3, 1.5), Math.sin(a) * 1.5, 3.7, Math.cos(a) * 1.5); }
    this.hats = [cap, top, crown]; this.head.add(cap, top, crown);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; add(this.stars, new THREE.OctahedronGeometry(0.42), mat(0xffbe3d, 0.3, 2), Math.cos(a) * 3, 0, Math.sin(a) * 3); }
    this.stars.position.y = 11.6; this.body.add(this.stars);
    this.group.add(this.body); this.group.visible = false;
  }
  private dress(i: number): void {
    if (i === this.kind) return;
    this.kind = i; const d = BOSSES[i]; i = i >> 1;
    this.fur.color.set(d.fur); this.snoutM.color.set(d.fur).lerp(new THREE.Color(0xffffff), i === 2 ? 0.18 : 0.4); this.eye.color.set(d.eyes); this.eye.emissive.set(d.eyes);
    this.suit.color.set([0x24452f, 0x1b2740, 0x120d14][i]);
    this.hats.forEach((h, k) => { h.visible = k === i; });
  }
  update(b: Boss, x: number, floor: number, z: number, t: number, dt: number): void {
    this.dress(b.index);
    const s = b.def.scale, die = b.state === 'die', ease = 1 - Math.exp(-dt * 11), rage = b.fighting ? b.phase : 0;
    this.group.position.set(x, floor - 13.5 * s * (1 - smooth(b.up)), z);
    const sq = b.flinch * b.flinch * 0.12;
    this.body.scale.set(s * (1 + sq), s * (1 - sq + Math.sin(t * 3) * 0.012), s * (1 + sq));
    this.body.rotation.y = die ? this.body.rotation.y + dt * (4 + b.t * 9) : Math.sin(t * 0.7) * 0.12;
    this.body.rotation.x = b.flinch * -0.22; this.body.rotation.z = Math.sin(t * 1.4) * 0.05;
    const stunned = b.stun > 0; this.stars.visible = stunned; this.stars.rotation.y = t * 4;
    this.head.rotation.z = stunned ? Math.sin(t * 7) * 0.28 : Math.sin(t * 1.1) * 0.05; this.head.rotation.x = stunned ? 0.3 : -0.12;
    // Arm poses, so each attack can be read before it lands
    const w = b.wind, k = w ? 1 - w.left / WINDUP[w.a] : 0; let L = [0.35, 0.25], R = [0.35, 0.25];
    if (die) L = R = [2.6, 0.7];
    else if (stunned) L = R = [0.1, 0.1];
    else if (w?.a === 'paper') R = [-1.2 + k * 0.2, 0.7];
    else if (w?.a === 'stomp') L = R = [2.7 + Math.sin(t * 40) * 0.08, 0.45];
    else if (w?.a === 'shields') L = R = [1.5, 0.1];
    else if (w?.a === 'short') L = R = [1.1, -0.55];
    else if (b.open > 1.1) L = R = [1.7, 0.2];
    [R, L].forEach((p, i) => { const a = this.arms[i], side = i ? -1 : 1; a.rotation.x += (-p[0] + Math.sin(t * 2 + i) * 0.06 - a.rotation.x) * ease; a.rotation.z += (side * p[1] - a.rotation.z) * ease; });
    this.jaw.scale.y = w || b.state === 'rise' ? 2.6 : 1; this.jaw.position.y = w || b.state === 'rise' ? -1.35 : -1.05;
    for (const m of this.flashM) { m.emissive.set(b.vulnerable ? 0xffb428 : 0xffffff); m.emissiveIntensity = b.flinch * 0.9 + (b.vulnerable ? 0.16 + Math.sin(t * 12) * 0.08 : 0); }
    this.tie.emissiveIntensity = b.vulnerable ? 2.4 : 0.5; this.eye.emissiveIntensity = stunned ? 0.3 : 2 + rage * 1.2;
  }
}
const smooth = (x: number) => x * x * (3 - 2 * x);
function mat(color: number, roughness: number, glow = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, emissive: glow ? color : 0x000000, emissiveIntensity: glow });
}
