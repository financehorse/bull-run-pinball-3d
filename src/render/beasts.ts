import * as THREE from 'three';
import type { Boss } from '../rules/boss';

const smooth = (x: number) => x * x * (3 - 2 * x);
const mat = (color: number, roughness: number, glow = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, emissive: glow ? color : 0x000000, emissiveIntensity: glow });
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
const ball = (r: number) => new THREE.SphereGeometry(r, 32, 22);
/** Flash white when hit, glow gold when open to double damage. */
function flash(ms: THREE.MeshStandardMaterial[], b: Boss, t: number): void { for (const m of ms) { m.emissive.set(b.vulnerable ? 0xffb428 : 0xffffff); m.emissiveIntensity = b.flinch * 0.9 + (b.vulnerable ? 0.16 + Math.sin(t * 12) * 0.08 : 0); } }
function starRing(): THREE.Group { const s = new THREE.Group(); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; put(s, new THREE.OctahedronGeometry(0.42), mat(0xffbe3d, 0.3, 2), Math.cos(a) * 3, 0, Math.sin(a) * 3); } return s; }

/** The Whale: a banker in a bow tie who breathes money. He faces the player. */
export class Whale {
  group = new THREE.Group();
  private body = new THREE.Group(); private skin = mat(0x2f5f8c, 0.45); private belly = mat(0xc9dbe6, 0.6); private eye = mat(0x7fe0ff, 0.3, 2.5); private tie = mat(0xff3f55, 0.5, 0.6);
  private jaw = new THREE.Group(); private tail = new THREE.Group(); private fins: THREE.Group[] = []; private spout: THREE.Mesh[] = []; private stars = starRing(); private wake: THREE.Mesh;
  constructor() {
    const black = mat(0x0b0d10, 0.3), gold = new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: 1, roughness: 0.25, emissive: 0x6b4300, emissiveIntensity: 0.6 });
    put(this.body, ball(5), this.skin, 0, 3.6, -1.2).scale.set(1.08, 0.86, 1.24);
    // Chin, with the grooves real ones have
    this.jaw.position.set(0, 2.1, 1); this.body.add(this.jaw);
    put(this.jaw, ball(4.2), this.belly, 0, 0, 0.8).scale.set(1.02, 0.5, 1.05);
    for (let i = -3; i <= 3; i++) put(this.jaw, new THREE.CapsuleGeometry(0.09, 3.2, 4, 8), mat(0x8fa9b8, 0.7), i * 0.95, -0.55 + Math.abs(i) * 0.12, 3.9 - Math.abs(i) * 0.5).rotation.x = 0.7;
    put(this.body, new THREE.TorusGeometry(3.6, 0.13, 8, 40, Math.PI), black, 0, 2.75, 1.5).rotation.set(Math.PI / 2 + 0.15, 0, Math.PI);
    for (const s of [1, -1]) {
      put(this.body, ball(0.85), mat(0xf2f7fa, 0.4), s * 3.2, 5, 3); put(this.body, ball(0.52), this.eye, s * 3.42, 5.12, 3.55);
      const lid = put(this.body, new THREE.BoxGeometry(1.9, 0.42, 0.6), this.skin, s * 3.2, 5.9, 3.3); lid.rotation.set(0.2, 0, s * 0.35);
      const f = new THREE.Group(); f.position.set(s * 4.9, 2.4, -0.4); this.body.add(f); this.fins.push(f);
      const g = new THREE.SphereGeometry(1, 20, 14); g.scale(2.6, 0.32, 1.25); g.translate(s * 2.1, 0, 0); put(f, g, this.skin);
    }
    // Bow tie and a very small bowler
    for (const s of [1, -1]) { const c = put(this.body, new THREE.ConeGeometry(0.85, 1.7, 4), this.tie, s * 0.95, 1.7, 5.7); c.rotation.z = (s * Math.PI) / 2; } put(this.body, ball(0.42), this.tie, 0, 1.7, 5.9);
    put(this.body, new THREE.CylinderGeometry(1.4, 1.4, 0.16, 28), black, 0, 8.1, 0.8); put(this.body, new THREE.SphereGeometry(0.98, 24, 12, 0, 7, 0, Math.PI / 2), black, 0, 8.15, 0.8); put(this.body, new THREE.CylinderGeometry(1.0, 1.0, 0.24, 24), gold, 0, 8.3, 0.8);
    this.tail.position.set(0, 3.4, -6.4); this.body.add(this.tail); put(this.tail, new THREE.ConeGeometry(1.9, 5.4, 18), this.skin, 0, 1.4, -1.7).rotation.x = -0.75;
    for (const s of [1, -1]) { const g = new THREE.SphereGeometry(1, 20, 12); g.scale(2.3, 0.3, 1.15); const o = put(this.tail, g, this.skin, s * 1.7, 3.8, -3.4); o.rotation.set(0.5, s * 0.4, s * 0.35); }
    const bill = new THREE.PlaneGeometry(1.5, 0.75), green = new THREE.MeshStandardMaterial({ color: 0x5fe08e, emissive: 0x16d98a, emissiveIntensity: 0.6, side: THREE.DoubleSide });
    for (let i = 0; i < 16; i++) this.spout.push(put(this.body, bill, green));
    this.wake = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: 0x9ab8ff, transparent: true, opacity: 0.5, depthWrite: false })); this.wake.rotation.x = -Math.PI / 2; this.group.add(this.wake);
    this.stars.position.y = 10.4; this.body.add(this.stars); this.group.add(this.body); this.group.visible = false;
  }
  private sunk = 0;
  update(b: Boss, x: number, floor: number, z: number, t: number, dt: number): void {
    const die = b.state === 'die', w = b.wind, ease = 1 - Math.exp(-dt * 7), diving = b.under > 0.35 || (w?.a === 'dive' && w.left < 0.25);
    this.sunk += ((diving ? 1 : 0) - this.sunk) * (1 - Math.exp(-dt * 6)); this.group.position.set(x, floor, z);
    const up = smooth(b.up) * (1 - this.sunk * 0.86); this.body.position.y = -10.5 * (1 - up) + Math.sin(t * 1.6) * 0.3;
    const sq = b.flinch * b.flinch * 0.1; this.body.scale.set(1 + sq, 1 - sq, 1 + sq).multiplyScalar(1.12);
    this.body.rotation.set((w?.a === 'stomp' ? -0.3 : 0) + this.sunk * 0.35, die ? this.body.rotation.y + dt * (3 + b.t * 6) : Math.sin(t * 0.6) * 0.16, Math.sin(t * 0.9) * 0.05 + (die ? b.t * 0.5 : 0));
    const open = w?.a === 'paper' || b.state === 'rise' ? 0.55 : b.open > 0 ? 0.25 : 0.06; this.jaw.rotation.x += (open - this.jaw.rotation.x) * ease;
    this.tail.rotation.x = Math.sin(t * 2.2) * 0.2 + (w?.a === 'stomp' ? -0.7 : 0); this.fins.forEach((f, i) => { const s = i ? -1 : 1; f.rotation.z = s * (Math.sin(t * 2 + i) * 0.2 - 0.25 + (w?.a === 'stomp' ? 0.9 : 0)); });
    // He blows banknotes while he is open, and all the time when furious
    const blowing = !die && (b.open > 0 || b.phase > 1 || b.state === 'rise');
    this.spout.forEach((m, i) => { const k = (t * 0.9 + i / 16) % 1, a = i * 2.4; m.visible = blowing; m.position.set(Math.cos(a) * k * 4, 7.6 + Math.sin(k * Math.PI) * 6.4, -1.6 + Math.sin(a) * k * 4); m.rotation.set(t * 3 + i, t * 2 + i * 2, 0); });
    this.wake.scale.setScalar(6 + ((t * 2.2) % 3)); (this.wake.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - ((t * 2.2) % 3) / 3);
    this.stars.visible = b.stun > 0; this.stars.rotation.y = t * 4;
    flash([this.skin, this.belly], b, t); this.tie.emissiveIntensity = b.vulnerable ? 2.4 : 0.6; this.eye.emissiveIntensity = b.stun > 0 ? 0.3 : 2 + b.phase * 1.2;
  }
}

/** The Black Swan: hovers over the roof and beats up a wind. */
export class Swan {
  group = new THREE.Group();
  private body = new THREE.Group(); private neck = new THREE.Group(); private head = new THREE.Group(); private wings: { arm: THREE.Group; tip: THREE.Group }[] = [];
  private down = mat(0x2a2440, 0.42); private sheen = mat(0x5a4a9a, 0.3); private eye = mat(0xff2440, 0.3, 3); private beak = mat(0xff3f2a, 0.35, 0.5); private stars = starRing(); private winds: THREE.Mesh[] = []; private beat = 0;
  constructor() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: 1, roughness: 0.25, emissive: 0x6b4300, emissiveIntensity: 0.6 }), black = mat(0x08070b, 0.4);
    put(this.body, ball(3), this.down, 0, 0, -0.6).scale.set(1, 0.82, 1.4);
    for (let i = 0; i < 5; i++) { const f = put(this.body, new THREE.ConeGeometry(0.7, 3.2, 8), this.sheen, (i - 2) * 0.75, 0.7, -4.6); f.rotation.set(-1.9, 0, (i - 2) * 0.22); }
    // An S-shaped neck
    const path = new THREE.CatmullRomCurve3([[0, 0.2, 2.6], [0, 1.8, 4.3], [0, 3.9, 4.1], [0, 5.6, 2.7], [0, 7, 3]].map(p => new THREE.Vector3(p[0], p[1], p[2])));
    put(this.neck, new THREE.TubeGeometry(path, 40, 0.85, 14), this.down); this.body.add(this.neck);
    put(this.neck, new THREE.TorusGeometry(1.0, 0.22, 10, 28), gold, 0, 2.6, 4.35).rotation.x = Math.PI / 2; put(this.neck, new THREE.OctahedronGeometry(0.55), mat(0xff2440, 0.2, 1.6), 0, 2.1, 5.4);
    this.head.position.set(0, 7.3, 3.1); this.neck.add(this.head); put(this.head, ball(1.3), this.down).scale.set(1, 0.95, 1.15);
    const bill = put(this.head, new THREE.ConeGeometry(0.62, 2.4, 12), this.beak, 0, -0.35, 2.1); bill.rotation.x = Math.PI / 2 + 0.25; put(this.head, ball(0.42), black, 0, 0.15, 1.45);
    for (const s of [1, -1]) { put(this.head, ball(0.34), this.eye, s * 0.72, 0.35, 0.92); const br = put(this.head, new THREE.BoxGeometry(0.95, 0.22, 0.4), black, s * 0.72, 0.72, 0.95); br.rotation.z = s * 0.45; }
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; put(this.head, new THREE.ConeGeometry(0.2, 0.95, 8), gold, Math.sin(a) * 1.05, 1.35 - Math.abs(i - 2) * 0.1, -0.1).rotation.z = -a; }
    // Two joints a side, with long feathers
    for (const s of [1, -1]) {
      const arm = new THREE.Group(), tip = new THREE.Group(); arm.position.set(s * 2, 1.1, 0); this.body.add(arm); tip.position.set(s * 4.4, 0, 0); arm.add(tip);
      const up = new THREE.SphereGeometry(1, 18, 12); up.scale(2.6, 0.45, 1.5); up.translate(s * 2.2, 0, 0); put(arm, up, this.down);
      const feather = (to: THREE.Group, x: number, len: number, lean: number, m: THREE.Material) => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.5, 0.12, len); g.translate(0, 0, -len * 0.8); const o = put(to, g, m, x, -0.05, 0.2); o.rotation.y = s * lean; };
      for (let i = 0; i < 6; i++) feather(arm, s * (0.4 + i * 0.75), 2 + i * 0.12, -0.08 * i, i % 2 ? this.sheen : this.down); for (let i = 0; i < 7; i++) feather(tip, s * i * 0.5, 2.6 - i * 0.1, -0.12 - i * 0.2, i % 2 ? this.sheen : this.down);
      this.wings.push({ arm, tip });
    }
    const streak = new THREE.PlaneGeometry(7, 0.16), air = new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(streak, air); m.rotation.x = -Math.PI / 2; this.winds.push(m); this.group.add(m); }
    this.stars.position.set(0, 9.6, 3); this.body.add(this.stars); this.group.add(this.body); this.group.visible = false;
  }
  update(b: Boss, x: number, floor: number, z: number, t: number, dt: number): void {
    const die = b.state === 'die', w = b.wind, gusting = b.blow > 0, up = smooth(b.up); this.group.position.set(x, floor, z);
    this.beat += dt * (gusting ? 17 : w?.a === 'gust' ? 3 : 5 + b.phase * 1.5);
    const flap = Math.sin(this.beat), raised = w?.a === 'gust' ? 0.9 : 0, open = b.stun > 0 ? -0.5 : flap * (gusting ? 0.75 : 0.42) + raised;
    this.body.position.set(0, (die ? 5 * up : 34 - 29 * up) + Math.sin(this.beat - 1) * 0.35, 0); this.body.scale.setScalar(1.3 * (1 + b.flinch * b.flinch * 0.1));
    this.body.rotation.set(w?.a === 'gust' ? -0.25 : 0.05, die ? this.body.rotation.y + dt * 9 : Math.sin(t * 0.8) * 0.18, die ? b.t * 0.6 : Math.sin(t * 1.3) * 0.07);
    this.wings.forEach((g, i) => { const s = i ? -1 : 1; g.arm.rotation.z = s * open; g.tip.rotation.z = s * open * 0.7; });
    this.neck.rotation.x = w?.a === 'paper' ? -0.35 : w?.a === 'short' ? 0.35 : Math.sin(t * 1.7) * 0.07; this.head.rotation.set(b.stun > 0 ? 0.6 : 0.12, 0, b.stun > 0 ? Math.sin(t * 7) * 0.4 : 0);
    const dirn = Math.sign(b.wind2) || 1;
    this.winds.forEach((m, i) => { m.visible = gusting; const k = (t * 1.6 + i * 0.137) % 1; m.position.set(dirn * (k * 70 - 35), 1 + (i % 4) * 1.3, -26 + ((i * 7.7) % 52)); });
    this.stars.visible = b.stun > 0; this.stars.rotation.y = t * 4;
    flash([this.down, this.sheen], b, t); this.eye.emissiveIntensity = b.stun > 0 ? 0.3 : 2.4 + b.phase * 1.2; this.beak.emissiveIntensity = b.vulnerable ? 2 : 0.5;
  }
}
