/** The city round the table: skyline, stock tape, helicopter, blimp, crane, money printer and traffic. Nothing here touches the ball. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game } from '../rules/game';
import { Rng } from '../rng';
import { ARCH, CRANE, FLOOR_Z, HELIPAD, ROOF, ROOF_BOX, TABLE_L, TABLE_W } from '../table/layout';
import { FIELD_Y0, labelTexture, tapeTexture, windowTexture } from './art';
import { GOLD, type ChartBoard } from './chart';
import { box, flat, glow, Layer, loose, metal, NEON, plain, raise, shape, sx, sz, tube } from './space';

const BILLS = 60;
/** Angle of the crane's arm while it waits: back along the left side, clear of the table. */
const PARKED = 2;

export class Scenery {
  group = new THREE.Group();
  /** The things standing on the table itself, hidden while the ball is in the Dark Pool. */
  constructor(chart: ChartBoard, private street: Layer) { this.cabinet(chart); this.skyline(); this.tape(); this.flyers(); this.crane(); this.booths(); this.traffic(); this.ghost(); }
  private tapeMap!: THREE.CanvasTexture; private heli = new THREE.Group(); private rotor!: THREE.Mesh; private tailRotor!: THREE.Mesh; private blimp = new THREE.Group(); private heliT = 0; private heliAt = new THREE.Vector3(0, 40, sz(236));
  private jib = new THREE.Group(); private trolley = new THREE.Group(); private cable!: THREE.Mesh; private hookY = 30; private swing = 0;
  private bills!: THREE.InstancedMesh; private billT = new Float32Array(BILLS).fill(9); private nextBill = 0; private printing = 0; private roller!: THREE.Mesh;
  private cars!: THREE.InstancedMesh; private beams!: THREE.InstancedMesh; private ghostMat!: THREE.MeshBasicMaterial; private blink: THREE.MeshStandardMaterial[] = []; private dummy = new THREE.Object3D();

  private add<T extends THREE.Object3D>(o: T, cast = true, receive = true): T { o.traverse(m => { if (m instanceof THREE.Mesh) { m.castShadow = cast; m.receiveShadow = receive; } }); this.group.add(o); return o; }

  private cabinet(chart: ChartBoard): void {
    const wood = new THREE.MeshStandardMaterial({ color: 0x10191d, metalness: 0.5, roughness: 0.42 }), trim = new THREE.MeshStandardMaterial({ color: 0xc89a3c, metalness: 0.95, roughness: 0.28 }), E = 5;
    const o = shape([[-E, FIELD_Y0 - 2.6], [TABLE_W + E, FIELD_Y0 - 2.6], [TABLE_W + E, TABLE_L + 3], [-E, TABLE_L + 3]]), hole = new THREE.Path();
    hole.moveTo(-0.25, FIELD_Y0); hole.lineTo(-0.25, ARCH.y); hole.absarc(ARCH.x, ARCH.y, ARCH.r + 0.25, Math.PI, 0, true); hole.lineTo(TABLE_W + 0.25, FIELD_Y0); hole.closePath(); o.holes.push(hole);
    this.add(new THREE.Mesh(raise(new THREE.ExtrudeGeometry(o, { depth: 5.4, bevelEnabled: false, curveSegments: 64 }), -2.8), wood));
    const t: THREE.BufferGeometry[] = []; for (const x of [-E, TABLE_W + E]) t.push(box(x, TABLE_L / 2 - 3.8, 2.6, 0.6, TABLE_L + 14, 0.5)); t.push(box(52, FIELD_Y0 - 2.6, 2.6, TABLE_W + 2 * E + 0.6, 0.7, 0.5)); this.add(new THREE.Mesh(mergeGeometries(t), trim));
    // The chart, on a hoarding at the back
    const W = 82, H = (W * 416) / 1536, board = new THREE.Group(), frame = new THREE.Mesh(new THREE.BoxGeometry(W + 1.8, H + 1.8, 1), wood); frame.position.z = -0.6;
    const edge = new THREE.Mesh(mergeGeometries([[0, H / 2 + 0.9, W + 2, 0.4], [0, -H / 2 - 0.9, W + 2, 0.4]].map(([x, y, w, h]) => { const g = new THREE.BoxGeometry(w, h, 0.6); g.translate(x, y, 0); return g; })), trim);
    board.add(frame, new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: chart.texture, toneMapped: false })), edge); board.rotation.x = -0.3; board.position.set(0, 6 + H / 2, sz(TABLE_L + 7.5)); this.add(board, false, false);
  }

  /** One mesh for the whole skyline. The windows light it. */
  private skyline(): void {
    const rng = new Rng(2024), gs: THREE.BufferGeometry[] = [], tops: THREE.BufferGeometry[] = [], spires: THREE.BufferGeometry[] = [], base = -78;
    const tower = (x: number, y: number, w: number, d: number, top: number, turn = 0) => {
      const h = top - base, g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal, u0 = rng.int(8) / 8, v0 = rng.int(8) / 8;
      for (let i = 0; i < uv.count; i++) { if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.001, 0.001); else uv.setXY(i, u0 + (uv.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? d : w)) / 42, v0 + (uv.getY(i) * h) / 42); }
      if (turn) g.rotateY(turn); g.translate(sx(x), base + h / 2, sz(y)); gs.push(g); tops.push(box(x, y, top, w + 0.5, d + 0.5, 0.35, turn));
      if (top > 26 && rng.next() < 0.6) spires.push(tube(x, y, top, 0.5, 9 + rng.next() * 9, 0.1, 6));
    };
    // Both sides fall away from the table and rise toward the back
    for (const s of [-1, 1]) for (let y = -20; y < 330; y += 17) for (let k = 0; k < 4; k++) {
      const off = 40 + k * 21 + rng.next() * 7, w = 11 + rng.next() * 7, d = 11 + rng.next() * 5, far = Math.max(0, (y - 170) / 160);
      tower(s < 0 ? -off : TABLE_W + off, y + rng.next() * 6, w, d, -44 + k * 7 + rng.next() * 16 + far * 58);
    }
    for (let i = 0; i < 16; i++) { const x = -90 + i * 19; tower(x + rng.next() * 5, 296 + rng.next() * 16, 14 + rng.next() * 6, 12, 14 + rng.next() * 30); tower(x + 8 + rng.next() * 5, 328, 15, 12, 30 + rng.next() * 34); }
    // Two landmark towers either side of the chart, stepping in as they climb
    for (const [x, t] of [[1.5, 0], [102.5, 0]] as const) { tower(x, 258, 11, 10, 15, t); tower(x, 258, 8, 7.4, 24, t); tower(x, 258, 4.6, 4.4, 30, t); spires.push(tube(x, 258, 30, 0.6, 12, 0.08, 6)); }
    const win = windowTexture(); this.add(new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ color: 0x141d2b, roughness: 0.6, metalness: 0.3, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0.62, envMapIntensity: 0.4 })), false, false);
    this.add(new THREE.Mesh(mergeGeometries(tops), plain(0x1a2836, 0.8)), false, false); this.add(new THREE.Mesh(mergeGeometries(spires), glow(0xff3f55, 0.9)), false, false);
    // Street glow far below
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(560, 620), new THREE.MeshBasicMaterial({ color: 0x0b1420 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, base, sz(150)); this.group.add(ground);
    const roads: THREE.BufferGeometry[] = []; for (const x of [-96, -75, -54, -32, 136, 157, 178, 199]) roads.push(box(x, 150, base + 0.1, 1.5, 600, 0.1)); for (let y = -30; y < 330; y += 17) roads.push(box(-110, y - 5, base + 0.1, 190, 1, 0.1), box(214, y - 5, base + 0.1, 190, 1, 0.1)); this.add(new THREE.Mesh(mergeGeometries(roads), glow(0xffa53d, 0.75)), false, false);
  }

  /** The stock tape: up the left wall, round the arch and down the right. */
  private tape(): void {
    const map = this.tapeMap = tapeTexture(), path: number[][] = [], r = ARCH.r + 0.1, share = map.userData.share as number;
    for (let y = 96; y < ARCH.y; y += 6) path.push([-0.1, y]); for (let a = 180; a >= 0; a -= 3) path.push([ARCH.x + Math.cos((a * Math.PI) / 180) * r, ARCH.y + Math.sin((a * Math.PI) / 180) * r]); for (let y = ARCH.y - 6; y > 96; y -= 6) path.push([TABLE_W + 0.1, y]);
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], z0 = 3, H = 3.1; let d = 0;
    path.forEach((p, i) => { if (i) { d += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); const a = i * 2; idx.push(a - 2, a, a - 1, a, a + 1, a - 1); } const u = d / ((H * 4096) / 96) / share; pos.push(sx(p[0]), z0, sz(p[1]), sx(p[0]), z0 + H, sz(p[1])); uv.push(u, 0, u, 1); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false })); this.street.group.add(m);
  }

  private flyers(): void {
    const h = this.heli, dark = new THREE.MeshStandardMaterial({ color: 0x1d2b3a, metalness: 0.6, roughness: 0.3 }), gold = metal(0xd9a640, 0.3), glassM = new THREE.MeshStandardMaterial({ color: 0x8fd6ff, metalness: 0.3, roughness: 0.05, emissive: 0x2a6f9c, emissiveIntensity: 0.5 });
    const cabin = new THREE.SphereGeometry(1.7, 24, 16); cabin.scale(1.5, 0.95, 0.95); const nose = new THREE.SphereGeometry(1.35, 20, 14); nose.scale(1, 0.85, 0.95); nose.translate(1.5, 0.05, 0);
    const boom = new THREE.CylinderGeometry(0.5, 0.2, 5, 10); boom.rotateZ(Math.PI / 2); boom.translate(-4.2, 0.35, 0); const fin = new THREE.BoxGeometry(1, 1.9, 0.18); fin.translate(-6.5, 1, 0); const mast = new THREE.CylinderGeometry(0.16, 0.16, 1, 8); mast.translate(0, 1.9, 0);
    const skids: THREE.BufferGeometry[] = []; for (const z of [-1.1, 1.1]) { const s = new THREE.CapsuleGeometry(0.12, 4, 4, 8); s.rotateZ(Math.PI / 2); s.translate(0.2, -2, z); skids.push(s); for (const x of [-0.8, 1.1]) { const l = new THREE.CylinderGeometry(0.08, 0.08, 1, 6); l.translate(x, -1.6, z * 0.85); skids.push(l); } }
    h.add(new THREE.Mesh(mergeGeometries([cabin, boom, fin, mast].map(loose)), dark), new THREE.Mesh(nose, glassM), new THREE.Mesh(mergeGeometries(skids.map(loose)), gold));
    const blades = new THREE.BoxGeometry(11, 0.08, 0.55), b2 = blades.clone(); b2.rotateY(Math.PI / 2); this.rotor = new THREE.Mesh(mergeGeometries([blades, b2]), new THREE.MeshStandardMaterial({ color: 0xc8d6de, transparent: true, opacity: 0.65, side: THREE.DoubleSide })); this.rotor.position.y = 2.4;
    this.tailRotor = new THREE.Mesh(new THREE.BoxGeometry(2, 0.22, 0.06), gold); this.tailRotor.position.set(-6.6, 1.3, 0.25); const red = glow(0xff3f55, 2); this.blink.push(red); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), red); lamp.position.set(0, -1.65, 0); h.add(this.rotor, this.tailRotor, lamp); h.scale.setScalar(1.15); this.add(h, true, false);
    // The blimp
    const b = this.blimp, hull = new THREE.SphereGeometry(5, 36, 24); hull.scale(2.3, 1, 1); const skin = new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.45, metalness: 0.15 }), stripe = new THREE.SphereGeometry(5.03, 36, 10, 0, Math.PI * 2, 1.35, 0.44); stripe.scale(2.3, 1, 1);
    const fins: THREE.BufferGeometry[] = []; for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = new THREE.BoxGeometry(3.4, y ? 3 : 0.25, z ? 3 : 0.25); f.translate(-9.4, y * 3, z * 3); fins.push(f); }
    const car = new THREE.CapsuleGeometry(0.9, 2.6, 6, 12); car.rotateZ(Math.PI / 2); car.translate(0.6, -5.4, 0);
    const word = labelTexture(['BUY HIGH'], 768, 176, '#0b1a20', 'rgba(0,0,0,0)', 150, '400', 'Array'), sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: word, transparent: true })); sign.position.set(0.8, 1.6, 4.95); sign.rotation.x = -0.3;
    const nav = glow(0x19e08f, 2); this.blink.push(nav); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), nav); tip.position.set(11.6, 0, 0); b.add(new THREE.Mesh(hull, skin), new THREE.Mesh(stripe, plain(0x16a36c, 0.5)), new THREE.Mesh(mergeGeometries([...fins, car].map(loose)), plain(0x1f6f4c, 0.5)), sign, tip); this.add(b, false, false);
  }

  /** Tower crane on the left, parked out of the way until a ball is in its yard. Its hook really does carry the ball up. */
  private crane(): void {
    const paint = plain(0xf0a826, 0.5), g: THREE.BufferGeometry[] = [], X = -9, Y = 205, H = 43, lattice = (len: number, h: number, w: number): THREE.BufferGeometry[] => {
      const out: THREE.BufferGeometry[] = [], rod = (a: THREE.Vector3, b: THREE.Vector3, r: number) => { const c = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 5); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); const m = a.clone().add(b).multiplyScalar(0.5); c.translate(m.x, m.y, m.z); out.push(c); };
      const P = (x: number, k: number) => new THREE.Vector3(x, k === 2 ? h : 0, k === 2 ? 0 : k ? w : -w), step = 4;
      for (const k of [0, 1, 2]) rod(P(0, k), P(len, k), 0.14); for (let x = 0; x < len - 0.1; x += step) { const n = Math.min(len, x + step); rod(P(x, 0), P(n, 2), 0.07); rod(P(x, 1), P(n, 2), 0.07); rod(P(x, 0), P(x, 1), 0.07); } return out;
    };
    for (const [dx, dy] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) g.push(box(X + dx, Y + dy, -70, 0.35, 0.35, H + 70)); for (let z = -20; z < H; z += 4) g.push(box(X, Y - 1.3, z, 3, 0.2, 0.25), box(X, Y + 1.3, z, 3, 0.2, 0.25), box(X - 1.3, Y, z, 0.2, 3, 0.25), box(X + 1.3, Y, z, 0.2, 3, 0.25));
    this.add(new THREE.Mesh(mergeGeometries(g), paint), false, false);
    const j = this.jib; j.position.set(sx(X), H, sz(Y)); const dx = CRANE.x - X, dy = CRANE.y - Y, reach = Math.hypot(dx, dy); this.swing = PARKED; j.add(new THREE.Mesh(mergeGeometries(lattice(reach + 5, 1.9, 0.9)), paint));
    const back = new THREE.BoxGeometry(12, 0.5, 2); back.translate(-6, 0.3, 0); const cab = new THREE.BoxGeometry(2.6, 2.6, 2.2); cab.translate(1.4, -1.6, 1.8); const mast = new THREE.ConeGeometry(1.2, 7, 4); mast.translate(0, 3.6, 0); j.add(new THREE.Mesh(mergeGeometries([back, cab, mast].map(loose)), paint)); const weight = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 2.6), plain(0x59636b, 0.8)); weight.position.set(-10, -1, 0); j.add(weight);
    const t = this.trolley; t.position.set(reach, -0.3, 0); t.add(new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 1.8), metal(0x44525c)));
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 5).translate(0, -0.5, 0), metal(0xb8c4cc)); const hook = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.2, 8, 20, 4.6), metal(0xd8e2e8, 0.2)); hook.name = 'hook'; hook.rotation.z = -0.8; t.add(this.cable, hook); j.add(t); this.add(j, false, false);
  }

  /** Low buildings on the dead ground at the front corners, and the money printer. */
  private booths(): void {
    const S = this.street, body: THREE.BufferGeometry[] = [], gold: THREE.BufferGeometry[] = [], stone: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
    // The printer, front left
    body.push(box(10, 15, 0, 13, 11, 4.4)); dark.push(box(10, 15.5, 4.4, 10.5, 6.5, 0.8), box(10, 9.3, 1.6, 9, 0.6, 1.4)); for (const x of [4.4, 15.6]) gold.push(box(x, 15, 4.4, 0.9, 11, 1.1));
    // The Exchange, front right
    stone.push(box(90, 13, 0, 15, 11, 0.8), box(90, 14.6, 0.8, 12.4, 7, 4.2), box(90, 13.4, 5, 14.4, 10, 0.7)); for (let i = 0; i < 6; i++) stone.push(tube(84 + i * 2.4, 9.4, 0.8, 0.5, 4.2, 0.42, 14)); const ped = new THREE.ExtrudeGeometry(shape([[-7.2, 0], [7.2, 0], [0, 2.5]]), { depth: 9.6, bevelEnabled: false }); ped.translate(sx(90), 5.7, sz(13.4) - 4.8);
    // Little shops behind them
    for (const [x, y, w, d, h] of [[5, 26, 7, 6, 3], [14.4, 27, 6, 6, 3.8], [84.4, 28, 5.6, 6, 3.4], [94, 29, 7, 7, 2.8], [4.4, 35, 5, 5, 2.4], [96, 38, 5, 5, 2.4]]) { body.push(box(x, y, 0, w, d, h)); gold.push(box(x, y, h, w + 0.4, d + 0.4, 0.25)); dark.push(box(x, y - d / 2 - 0.05, 0.6, w * 0.7, 0.2, h * 0.5)); }
    S.add(new THREE.Mesh(mergeGeometries(body), plain(0x23444e, 0.55))); S.add(new THREE.Mesh(mergeGeometries(gold), new THREE.MeshStandardMaterial({ color: 0xe0a93c, metalness: 0.9, roughness: 0.3 }))); S.add(new THREE.Mesh(mergeGeometries(stone), plain(0xcfc6ae, 0.75))); S.add(new THREE.Mesh(ped, plain(0xcfc6ae, 0.75))); S.add(new THREE.Mesh(mergeGeometries(dark), glow(0xffd38a, 0.55)), false, false);
    this.roller = S.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 9.6, 8), metal(0xb8c4cc, 0.3))); this.roller.rotation.z = Math.PI / 2; this.roller.position.set(sx(10), 5.6, sz(17.5));
    for (const [txt, x, y, z, w, tilt] of [['MONEY PRINTER', 10, 9.1, 3.65, 10, -0.5], ['THE EXCHANGE', 90, 8.1, 6.5, 8.4, -0.4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.15), flat(labelTexture([txt], 768, 115, GOLD, '#0a171b', 92))); m.position.set(sx(x), z, sz(y)); m.rotation.x = tilt; S.group.add(m); }
    this.bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x5fe08e, emissive: 0x16d98a, emissiveIntensity: 0.45, side: THREE.DoubleSide, roughness: 0.7 }), BILLS); this.bills.frustumCulled = false; this.hideAll(this.bills); this.group.add(this.bills);
  }
  private hideAll(m: THREE.InstancedMesh): void { this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, this.dummy.matrix); this.dummy.scale.setScalar(1); }

  /** Cabs running along both side rails. */
  private traffic(): void {
    const car = mergeGeometries([[1.5, 0.75, 3, 0.4, 0], [1.3, 0.6, 1.5, 1, 0.15]].map(([w, h, d, y, z]) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, y, z); return g; }));
    this.cars = new THREE.InstancedMesh(car, plain(0xffffff, 0.4), 14); const lamp = mergeGeometries([-0.45, 0.45].map(x => { const g = new THREE.BoxGeometry(0.32, 0.25, 0.1); g.translate(x, 0.5, -1.52); return g; })); this.beams = new THREE.InstancedMesh(lamp, glow(0xfff2c4, 2.2), 14);
    const cols = [0xffc22e, 0xffc22e, 0x2c3a46, 0xffc22e, 0xc8303f, 0xe8eef0, 0xffc22e]; for (let i = 0; i < 14; i++) this.cars.setColorAt(i, new THREE.Color(cols[i % 7])); this.cars.castShadow = true; this.cars.frustumCulled = this.beams.frustumCulled = false; this.group.add(this.cars, this.beams);
  }
  /** Thin lines showing where the Rooftop is while the ball is somewhere else. */
  private ghost(): void {
    const R = ROOF_BOX, z = FLOOR_Z[ROOF], pts = [[R.x0, 146], [R.x0, 184], [29, R.y1], [71, R.y1], [R.x1, 184], [R.x1, 146]], gs: THREE.BufferGeometry[] = [];
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.BoxGeometry(l, 0.3, 0.3); g.rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate(sx((a[0] + b[0]) / 2), z, sz((a[1] + b[1]) / 2)); gs.push(g); }
    this.ghostMat = new THREE.MeshBasicMaterial({ color: NEON.blue, transparent: true, opacity: 0.13, depthWrite: false }); this.street.group.add(new THREE.Mesh(mergeGeometries(gs), this.ghostMat));
  }

  /** Runs the money printer for a while. */
  print(seconds: number): void { this.printing = Math.max(this.printing, seconds); }
  /** The helicopter comes in over the Helipad. */
  landing(): void { this.heliT = 3.2; }

  update(game: Game, t: number, dt: number, floor: number): void {
    this.tapeMap.offset.x = (t * 0.035) % 1;
    // Helicopter: laps behind the Penthouse, or hovers above the pad when a ball lands there
    this.heliT -= dt; const near = this.heliT > 0 && floor === ROOF, a = t * 0.32, goal = near ? [sx(HELIPAD.x + 9), FLOOR_Z[ROOF] + 17, sz(HELIPAD.y + 9)] : [Math.sin(a) * 46, 33 + Math.sin(t * 0.7) * 2, sz(262) + Math.sin(a * 2) * 5], k = 1 - Math.exp(-dt * (near ? 2.4 : 1.2));
    const vx = goal[0] - this.heliAt.x; this.heliAt.x += vx * k; this.heliAt.y += (goal[1] - this.heliAt.y) * k; this.heliAt.z += (goal[2] - this.heliAt.z) * k; this.heli.position.copy(this.heliAt); const face = Math.cos(a) >= 0 ? 0 : Math.PI; this.heli.rotation.y += (face - this.heli.rotation.y) * k; this.heli.rotation.z = -0.12; this.rotor.rotation.y = t * 26; this.tailRotor.rotation.z = t * 31;
    this.blimp.position.set(sx(-34) + Math.sin(t * 0.07) * 10, 27 + Math.sin(t * 0.4) * 1.2, sz(236) + Math.cos(t * 0.07) * 8); this.blimp.rotation.y = 0.35 + Math.cos(t * 0.07) * 0.15;
    for (const m of this.blink) m.emissiveIntensity = t % 1.2 < 0.15 ? 5 : 0.5;
    // The hook follows a ball on its way up, and otherwise waits over the yard
    const w = game.world, ci = w.railIndex('craneLift'), up = w.balls.find(b => b.mode === 'rail' && b.rail === ci), waiting = w.balls.some(b => b.mode === 'held' && b.x > 55 && b.x < 70 && b.y > 155 && b.y < 170 && b.floor === 0), tx = up ? up.x : CRANE.x, ty = up ? up.y : CRANE.y;
    const dx = tx + 9, dy = ty - 205, busy = !!up || waiting, aim = busy ? Math.atan2(dy, dx) : PARKED + Math.sin(t * 0.3) * 0.06, reach = Math.hypot(dx, dy), kk = 1 - Math.exp(-dt * (up ? 14 : waiting ? 7 : 1.6)); this.swing += (aim - this.swing) * kk; this.jib.rotation.y = this.swing; this.trolley.position.x += (reach - this.trolley.position.x) * kk;
    const want = up ? up.z + 3.4 : waiting ? 3.4 : 27; this.hookY += (want - this.hookY) * (up ? 1 : 1 - Math.exp(-dt * 4)); const len = 43 - 0.3 - this.hookY; this.cable.scale.y = len; this.trolley.children[2].position.y = -len - 0.7;
    // Banknotes
    this.printing -= dt; this.roller.rotation.x = t * (this.printing > 0 ? 14 : 1.2); if (this.printing > 0) for (let i = 0; i < 2; i++) { const b = this.nextBill; this.nextBill = (b + 1) % BILLS; if (this.billT[b] > 1.9) this.billT[b] = 0; }
    let any = false; for (let i = 0; i < BILLS; i++) {
      if (this.billT[i] > 2.2) continue; any = true; const q = (this.billT[i] += dt), s = q > 2 ? 0 : Math.min(1, q * 6), h = i * 2.399;
      this.dummy.position.set(sx(10) + Math.cos(h) * q * 7 + Math.sin(q * 5 + i) * 0.6, 6 + 15 * q - 7.5 * q * q, sz(12) + Math.sin(h) * q * 6); this.dummy.rotation.set(q * 5 + i, q * 3 + i * 2, q * 2); this.dummy.scale.setScalar(s); this.dummy.updateMatrix(); this.bills.setMatrixAt(i, this.dummy.matrix);
    } this.dummy.scale.setScalar(1); if (any) this.bills.instanceMatrix.needsUpdate = true; this.bills.visible = any;
    for (let i = 0; i < 14; i++) { const left = i < 7, v = 13 + (i % 3) * 0, L = TABLE_L + 14, y = ((t * v + i * (L / 7) + (i % 2) * 7) % L) - 10; this.dummy.position.set(sx(left ? -2.6 : TABLE_W + 2.6), 2.65, sz(left ? y : TABLE_L + 3 - y - 10)); this.dummy.rotation.set(0, left ? 0 : Math.PI, 0); this.dummy.updateMatrix(); this.cars.setMatrixAt(i, this.dummy.matrix); this.beams.setMatrixAt(i, this.dummy.matrix); }
    this.cars.instanceMatrix.needsUpdate = this.beams.instanceMatrix.needsUpdate = true;
    this.ghostMat.opacity = floor === ROOF ? 0 : 0.13;
  }
}
