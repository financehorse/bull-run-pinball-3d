/** Everything on the three floors that the ball can hit, light up or fall into. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game } from '../rules/game';
import type { World } from '../physics/world';
import {
  ABYSS, ARCH, BALL_R, BULL, BUMPERS, CALLS, CANDLES, CRANE, CRATES, CX, DARK, DEEP_SPOT, DISC, DOOR, EPS, FED, FLAPS, FLIPPERS, FOMO, GATE, GOLDS, HELIPAD, HOLLOW, idNumber, INSERTS, IPO, LANE_X,
  PIT, PLUNGER_Y, POCKETS, POOL, POOL_BOX, PUTS, ROOF, ROOF_BOX, ROTORS, SHIELDS, SLINGS, SPINNER, shapes, STREET, TABLE_W, VAULT, type FlipperDef, type InsertDef, type TargetDef,
} from '../table/layout';
import { capTexture, discTexture, FIELD_Y0, FIELD_Y1, hatchTexture, labelTexture, poolTexture, roofTexture, streetTexture } from './art';
import { BLUE, GOLD, GREEN, RED } from './chart';
import { portrait } from './portraits';
import { box, disc, flat, glow, hoop, Layer, loose, metal, NEON, plain, raise, shape, sx, sz, tube, wall } from './space';
import { buildWindows } from './tracks';

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const HUE = { green: GREEN, gold: GOLD, red: RED, blue: BLUE };

export class Board {
  layers = [STREET, ROOF, POOL].map(f => new Layer(f));
  /** Colour of the cabinet lighting, which follows the market. */
  private edges: THREE.MeshStandardMaterial[] = []; private mood = new THREE.Color(NEON.outer); private moodT = new THREE.Color();
  private flippers: THREE.Mesh[] = []; private flipMats: THREE.MeshStandardMaterial[] = [];
  private bumpers: { ring: Mesh; cap: THREE.Mesh; pulse: number }[] = [];
  private drops: { id: string; g: THREE.Group; mat: THREE.MeshStandardMaterial; drop: number; up: THREE.Color; down: THREE.Color; depth: number }[] = [];
  private stands: { id: string; mat: THREE.MeshStandardMaterial; pulse: number }[] = [];
  private slingMats: THREE.MeshStandardMaterial[] = []; private slingPulse = [0, 0];
  private inserts: { def: InsertDef; on: THREE.Color; k: number; shown: number; from: number; to: number; layer: number }[] = []; private insertCol: THREE.BufferAttribute[] = [];
  private rims: Record<string, THREE.MeshStandardMaterial> = {}; private rotors: THREE.Group[] = [];
  private spinner!: THREE.Mesh; private gate!: THREE.Mesh; private gateOpen = 0; private plunger!: THREE.Group; private plungerPos = 0;
  private hatch!: Mesh; private pitGlow!: THREE.MeshStandardMaterial; private disc!: THREE.Mesh; private vaultDoor!: THREE.Group;
  private bull = new THREE.Group(); private bullHead = new THREE.Group(); private bullMat!: THREE.MeshStandardMaterial; private bullPulse = 0; private bullRage = 0; private hollowMat!: THREE.MeshStandardMaterial;
  private face!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; private faceRank = -1; private facePop = 0; private attractT = 0; private ink = new THREE.Color();

  constructor(private aniso: number, holes: number[][][]) {
    this.floors(holes); this.walls(); this.lights(); this.makeFlippers(); this.makeBumpers(); this.targets(); this.slings(); this.pockets(); this.pit(); this.moving(); this.statue(); this.portrait();
  }

  /* ---------- Floors ---------- */
  private floors(holes: number[][][]): void {
    const [street, roof, pool] = this.layers, f = new THREE.Shape();
    f.moveTo(0, FIELD_Y0); f.lineTo(TABLE_W, FIELD_Y0); f.lineTo(TABLE_W, ARCH.y); f.absarc(ARCH.x, ARCH.y, ARCH.r, 0, Math.PI, false); f.closePath();
    for (const h of holes) { const p = new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))); f.holes.push(p); }
    const picture = (g: THREE.BufferGeometry, x0: number, x1: number, y0: number, y1: number) => { const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0)); return raise(g); };
    street.add(new THREE.Mesh(picture(new THREE.ShapeGeometry(f, 64), 0, TABLE_W, FIELD_Y0, FIELD_Y1), new THREE.MeshStandardMaterial({ map: streetTexture(this.aniso), roughness: 0.38, metalness: 0.05, envMapIntensity: 0.5 })), false);
    buildWindows(holes, street);
    // The roof is glass: Midtown shows through it
    const R = ROOF_BOX, rs = shape([[R.x0, R.y0], [R.x1, R.y0], [R.x1, 184], [71, R.y1], [29, R.y1], [R.x0, 184]]);
    const glass = roof.add(new THREE.Mesh(picture(new THREE.ShapeGeometry(rs), R.x0, R.x1, R.y0, R.y1), new THREE.MeshStandardMaterial({ map: roofTexture(this.aniso), transparent: true, opacity: 0.93, roughness: 0.16, metalness: 0.25, envMapIntensity: 0.7 })), false); glass.renderOrder = 3;
    const P = POOL_BOX, ps = shape([[P.x0, P.y0], [P.x1, P.y0], [P.x1, 84], [73, P.y1], [27, P.y1], [P.x0, 84]]);
    pool.add(new THREE.Mesh(picture(new THREE.ShapeGeometry(ps), P.x0, P.x1, P.y0, P.y1), new THREE.MeshStandardMaterial({ map: poolTexture(this.aniso), roughness: 0.18, metalness: 0.3, envMapIntensity: 0.8 })), false);
    // Rock round the pool, with pillars that hold the street up
    const rock = new THREE.Shape([[-14, -14], [118, -14], [118, 116], [-14, 116]].map(p => new THREE.Vector2(p[0], p[1]))); rock.holes.push(new THREE.Path([[P.x0, P.y0], [P.x1, P.y0], [P.x1, 84], [73, P.y1], [27, P.y1], [P.x0, 84]].map(p => new THREE.Vector2(p[0], p[1]))));
    pool.add(new THREE.Mesh(raise(new THREE.ExtrudeGeometry(rock, { depth: 0.6, bevelEnabled: false }), -0.4), plain(0x15122a, 0.85)), false);
    const pillars: THREE.BufferGeometry[] = [], bands: THREE.BufferGeometry[] = [], pipes: THREE.BufferGeometry[] = [];
    for (const x of [5, 95]) for (const y of [36, 66, 96]) { pillars.push(tube(x, y, 0, 4, 1.6, 4, 8), tube(x, y, 1.6, 3, 9, 2.8, 20)); bands.push(hoop(x, y, 3.05, 0.18, 3), hoop(x, y, 2.95, 0.18, 9.4)); }
    for (const s of [0, 1, 2]) { const g = new THREE.CylinderGeometry(1, 1, 104, 14); g.rotateZ(Math.PI / 2); g.translate(sx(50), 2.2 + s * 2.4, sz(100 + s * 3)); pipes.push(g); }
    pool.add(new THREE.Mesh(mergeGeometries(pillars), plain(0x2a2647, 0.8))); pool.add(new THREE.Mesh(mergeGeometries(bands), glow(NEON.violet, 1.2)), false, false); pool.add(new THREE.Mesh(mergeGeometries(pipes), metal(0x4b4a72, 0.4)));
  }

  private walls(): void {
    const bodies = new Map<string, THREE.BufferGeometry[]>(), neon = new Map<string, THREE.BufferGeometry[]>(), push = (m: typeof bodies, k: string, g: THREE.BufferGeometry) => { const a = m.get(k); if (a) a.push(g); else m.set(k, [g]); };
    for (const s of shapes) {
      if (s.style === 'hidden') continue;
      const h = s.h > 20 ? 2.6 : s.h;
      if (s.kind === 'circle') { const g = new THREE.CylinderGeometry(s.r, s.r, h, 18); g.translate(sx(s.x1), h / 2, sz(s.y1)); push(bodies, s.floor + ':rubber', loose(g)); continue; }
      push(bodies, s.floor + (s.style === 'outer' ? ':outer' : ':inner'), loose(wall(s, s.r, 0, h)));
      // Skip the lit strip under the apron, where it would only shine through as stray pixels.
      const under = s.floor === STREET && s.style === 'outer' && s.y1 < 0;
      push(neon, s.floor + ':' + s.style, loose(wall(under ? { ...s, y1: 9.6 } : s, s.r * 0.62, h, 0.12)));
    }
    for (const [k, gs] of bodies) {
      const [f, kind] = k.split(':'), L = this.layers[+f], glassy = +f === ROOF && kind === 'inner';
      const m = kind === 'rubber' ? plain(0xe9eef0, 0.7) : glassy ? new THREE.MeshStandardMaterial({ color: 0x9fd0ff, metalness: 0.5, roughness: 0.15 }) : metal(kind === 'outer' ? 0x5b6f78 : +f === POOL ? 0x6a6796 : 0x8397a2);
      L.add(new THREE.Mesh(mergeGeometries(gs), m));
    }
    for (const [k, gs] of neon) { const [f, st] = k.split(':'), m = glow(NEON[st as 'gold'], st === 'gold' ? 0.9 : 1.35); if (st === 'outer') this.edges.push(m); this.layers[+f].add(new THREE.Mesh(mergeGeometries(gs), m), false, false); }
    // Apron: hides the drain
    const a = raise(new THREE.ExtrudeGeometry(shape([[19.7, -8.4], [19.7, 10.5], [36.6, 4], [40.6, 2], [59.4, 2], [63.4, 4], [80.3, 10.5], [80.3, -8.4]]), { depth: 0.35, bevelEnabled: false }), 2.85);
    this.layers[0].add(new THREE.Mesh(a, new THREE.MeshStandardMaterial({ color: 0x15262b, metalness: 0.6, roughness: 0.4 })));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(19, 5.2), new THREE.MeshStandardMaterial({ map: labelTexture(['BULL RUN 3D'], 640, 175, GOLD, 'rgba(0,0,0,0)', 118, '400', 'Array'), roughness: 0.6, transparent: true })); plate.rotation.x = -Math.PI / 2; plate.position.set(sx(CX), 3.24, sz(-3.2)); this.layers[0].add(plate, false);
  }

  /* ---------- Playfield lights: one mesh per floor, coloured corner by corner ---------- */
  private lights(): void {
    for (let f = 0; f < 3; f++) {
      const gs: THREE.BufferGeometry[] = [], rings: THREE.BufferGeometry[] = []; let n = 0;
      for (const def of INSERTS) {
        if (def.floor !== f) continue;
        const s = def.size ?? 1; let g: THREE.BufferGeometry;
        if (def.shape === 'dot') g = new THREE.CircleGeometry(s, 24); else if (def.shape === 'bar') g = new THREE.PlaneGeometry(1.5, 1.9);
        else g = new THREE.ShapeGeometry(shape([[0, 2.3], [1.8, -0.25], [0.72, -0.25], [0.72, -1.9], [-0.72, -1.9], [-0.72, -0.25], [-1.8, -0.25]]));
        if (def.rot) g.rotateZ((def.rot * Math.PI) / 180);
        g.rotateX(-Math.PI / 2); g.translate(sx(def.x), 0.05, sz(def.y)); g = loose(g); const c = g.attributes.position.count; gs.push(g);
        this.inserts.push({ def, on: new THREE.Color(def.color), k: 0, shown: -1, from: n, to: n + c, layer: f }); n += c;
        if (def.shape === 'dot') { const r = new THREE.RingGeometry(s, s + 0.2, 24); r.rotateX(-Math.PI / 2); r.translate(sx(def.x), 0.04, sz(def.y)); rings.push(r); }
        if (def.label) {
          const c2 = document.createElement('canvas'); c2.width = c2.height = 128; const x = c2.getContext('2d')!;
          x.font = '800 78px Technor'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#04100c'; x.strokeStyle = '#dfeee6'; x.lineWidth = 9; x.strokeText(def.label, 64, 68); x.fillText(def.label, 64, 68);
          const t = new THREE.CanvasTexture(c2); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
          const p = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.9, s * 1.9), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.set(sx(def.x), 0.08, sz(def.y)); p.renderOrder = 4; this.layers[f].group.add(p);
        }
      }
      const g = mergeGeometries(gs), col = new THREE.BufferAttribute(new Float32Array(n * 3), 3); col.setUsage(THREE.DynamicDrawUsage); g.setAttribute('color', col); this.insertCol.push(col);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })), r = new THREE.Mesh(mergeGeometries(rings), new THREE.MeshBasicMaterial({ color: 0x33474e })); this.layers[f].group.add(m, r);
      if (f === ROOF) { for (const q of [m, r]) { q.material.transparent = true; q.renderOrder = 4; } }
    }
  }

  /* ---------- Parts ---------- */
  private makeFlippers(): void {
    const outline = ({ len, r1, r2 }: FlipperDef, inset: number) => { const a0 = Math.acos((r1 - r2) / len), s = new THREE.Shape(); s.absarc(0, 0, r1 - inset, a0, Math.PI * 2 - a0, false); s.absarc(len, 0, r2 - inset, -a0, a0, false); s.closePath(); return s; };
    for (const p of FLIPPERS) {
      const i = p.side < 0, small = p.len < 8, L = this.layers[p.floor];
      const make = (inset: number, z: number, h: number) => { const g = new THREE.ExtrudeGeometry(outline(p, inset), { depth: h, bevelEnabled: false, curveSegments: 14 }); if (i) { g.scale(-1, 1, 1); flipWinding(g); } g.translate(0, 0, z); g.rotateX(-Math.PI / 2); return g; };
      const rubber = new THREE.Mesh(make(0, 0.4, 1.9), new THREE.MeshStandardMaterial({ color: i ? 0xd8263d : 0x0fae6c, roughness: 0.55, emissive: 0x58b8ff, emissiveIntensity: 0 }));
      const top = new THREE.Mesh(make(0.26, 2.3, 0.35), new THREE.MeshStandardMaterial({ color: small ? 0xf0c766 : 0xb9c6c2, roughness: 0.45, metalness: small ? 0.5 : 0.1, emissive: 0x58b8ff, emissiveIntensity: 0 }));
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), new THREE.MeshStandardMaterial({ color: 0xd2a546, metalness: 1, roughness: 0.25 })); pin.position.y = 2.78;
      rubber.add(top, pin); rubber.position.set(sx(p.x), 0, sz(p.y)); this.flippers.push(L.add(rubber)); this.flipMats.push(rubber.material, top.material);
    }
  }
  private makeBumpers(): void {
    const white = [0, 1, 2].map(() => plain(0xe8eef0, 0.4)), under = [0, 1, 2].map(() => plain(0x222233)), stem = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: 0x1c2c33, metalness: 0.6, roughness: 0.35 }));
    for (const b of BUMPERS) {
      const x = sx(b.x), z = sz(b.y), L = this.layers[b.floor], col = HUE[b.color], map = capTexture(b.label, col);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.8, b.r, 2.5, 32), stem[b.floor]); body.position.set(x, 1.25, z);
      const ring: Mesh = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.92, 0.3, 10, 36), glow(col, 1.6)); ring.rotation.x = Math.PI / 2; ring.position.set(x, 2.5, z);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.95, b.r * 0.8, 0.7, 32), [white[b.floor], new THREE.MeshStandardMaterial({ map, roughness: 0.35, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 }), under[b.floor]]); cap.position.set(x, 3.3, z); cap.rotation.y = Math.PI / 2;
      L.add(body); L.add(ring, false, false); L.add(cap); this.bumpers.push({ ring, cap, pulse: 0 });
    }
  }
  private targets(): void {
    const drop = (c: TargetDef, up: string, down: string, w: number, h: number, wick: boolean) => {
      const g = new THREE.Group(), mat = glow(up, 0.75); mat.roughness = 0.4;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, h, w), mat); body.position.y = h / 2 + 0.15; g.add(body);
      if (wick) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 1.7, 0.24), mat); k.position.y = 2.2; g.add(k); }
      g.position.set(sx(c.x), 0, sz(c.y)); g.rotation.y = Math.atan2(c.ny, c.nx); this.layers[c.floor].add(g); this.drops.push({ id: c.id, g, mat, drop: 0, up: new THREE.Color(up), down: new THREE.Color(down), depth: h + 1.9 });
    };
    for (const c of CANDLES) drop(c, RED, GREEN, 2.5, 2.7, true);
    for (const c of [...CALLS, ...PUTS]) drop(c, BLUE, GOLD, 2.3, 2.5, false);
    for (const c of CRATES) drop(c, '#c98a4a', GOLD, 1.75, 2.3, false);
    for (const c of SHIELDS) drop(c, RED, GOLD, c.hw * 2, 3.4, false);
    const stand = (ts: TargetDef[], col: string) => { for (const t of ts) { const mat = glow(col, 0.4), m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, t.hw * 2 + 0.1), mat); m.position.set(sx(t.x), 1.4, sz(t.y)); m.rotation.y = Math.atan2(t.ny, t.nx); this.layers[t.floor].add(m); this.stands.push({ id: t.id, mat, pulse: 0 }); } };
    stand(EPS, GREEN); stand(GOLDS, GOLD); stand(FOMO, BLUE); stand(IPO, GREEN); stand(DARK, '#7a6bff');
    this.hollowMat = metal(0x7c79a8, 0.4); const h = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.6, HOLLOW.hw * 2), this.hollowMat); h.position.set(sx(HOLLOW.x), 1.3, sz(HOLLOW.y)); h.rotation.y = Math.atan2(HOLLOW.ny, HOLLOW.nx); this.layers[POOL].add(h);
  }
  private slings(): void {
    const bars: THREE.BufferGeometry[] = [], L = this.layers[0];
    SLINGS.forEach((s, i) => {
      const cx = (s.pts[0][0] + s.pts[1][0] + s.pts[2][0]) / 3, cy = (s.pts[0][1] + s.pts[1][1] + s.pts[2][1]) / 3;
      const g = raise(new THREE.ExtrudeGeometry(shape(s.pts), { depth: 2.1, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.12, bevelSegments: 2 }), 0.1);
      const mat = new THREE.MeshStandardMaterial({ color: i ? 0x5e1420 : 0x0c4a33, roughness: 0.35, metalness: 0.2, emissive: i ? 0xff3f55 : 0x16d98a, emissiveIntensity: 0.12 }); L.add(new THREE.Mesh(g, mat)); this.slingMats.push(mat);
      // Gold bars stacked on top, well clear of the ball
      for (const [dx, dy, h] of [[-0.2, 0, 0], [0.1, 1.5, 0], [0, 0.75, 0.62]]) bars.push(box(cx + dx * (i ? -1 : 1), cy + dy, 2.35 + h, 2, 1.1, 0.6, i ? -0.35 : 0.35));
    });
    L.add(new THREE.Mesh(mergeGeometries(bars), new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: 1, roughness: 0.26 })));
  }

  /** Holes in the floor, and what stands round each one. */
  private pockets(): void {
    for (const p of POCKETS) {
      const L = this.layers[p.floor], m = this.rims[p.id] = glow(p.floor === POOL ? NEON.violet : NEON.gold, 0.5);
      const hole = new THREE.Mesh(disc(p.x, p.y, 1.7, 0.06, 32), new THREE.MeshBasicMaterial({ color: 0x010202 })), rim = new THREE.Mesh(hoop(p.x, p.y, 1.75, 0.14, 0.08, 36), m); hole.renderOrder = rim.renderOrder = 4; hole.material.transparent = p.floor === ROOF; L.group.add(hole, rim);
    }
    // The Fed: a temple
    const stone = plain(0xcfc6ae, 0.75), street = this.layers[0], cols: THREE.BufferGeometry[] = [];
    for (const x of [CX - 3, CX + 3]) for (const y of [-3.4, -0.9, 1.6]) cols.push(tube(x, FED.y + y, 0, 0.4, 4.4, 0.34));
    cols.push(box(CX, FED.y + 1.8, 4.4, 7.6, 2.8, 0.4)); street.add(new THREE.Mesh(mergeGeometries(cols), stone));
    const ped = new THREE.ExtrudeGeometry(shape([[-3.8, 0], [3.8, 0], [0, 1.9]]), { depth: 2.8, bevelEnabled: false }); ped.translate(sx(CX), 4.8, sz(FED.y + 1.8) - 1.4); street.add(new THREE.Mesh(ped, stone));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.1), flat(labelTexture(['THE FED'], 512, 104, '#ffd88a', '#1a1408', 96))); sign.position.set(sx(CX), 4.75, sz(FED.y + 0.15)); sign.rotation.x = -0.7; street.group.add(sign);
    // A round bank-vault door, standing open behind its pocket
    const steel = metal(0xb8c4cc, 0.28), brass = new THREE.MeshStandardMaterial({ color: 0xe0a93c, metalness: 1, roughness: 0.25 }), d = this.vaultDoor = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.18, 8, 40), this.rims.vault); ring.rotation.x = Math.PI / 2; ring.position.y = 0.45; d.add(new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.8, 40), steel), ring);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.9, 10), brass); b.rotation.z = Math.PI / 2; b.rotation.order = 'YXZ'; b.rotation.y = (i * Math.PI) / 4; b.position.y = 0.62; d.add(b); }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), brass); hub.position.y = 0.7; d.add(hub);
    const holder = new THREE.Group(); holder.position.set(sx(VAULT.x + 3.2), 4.4, sz(VAULT.y + 6.4)); holder.rotation.set(1.0, 0, 0.35); holder.add(d); street.add(holder);
    // Landing lights round the Helipad, and candles of violet fire round the Abyss
    const beacons: THREE.BufferGeometry[] = [], flames: THREE.BufferGeometry[] = [];
    for (const [x, y] of [[-4.4, -2], [-4.4, 3.6], [4.4, -2], [4.4, 3.6], [0, 6.4]]) { beacons.push(tube(HELIPAD.x + x, HELIPAD.y + y, 0, 0.32, 0.9, 0.2)); flames.push(tube(ABYSS.x + x, ABYSS.y + y, 0, 0.5, 2.6, 0.12, 8)); }
    this.layers[ROOF].add(new THREE.Mesh(mergeGeometries(beacons), glow(0xff3f55, 1.8)), false, false); this.layers[POOL].add(new THREE.Mesh(mergeGeometries(flames), glow(NEON.violet, 1.6)), false, false);
    // Pallets behind the crane's crates
    street.add(new THREE.Mesh(mergeGeometries([box(CRANE.x + 3.4, CRANE.y + 5.4, 0, 2.6, 2, 1.8, 0.37), box(CRANE.x + 0.4, CRANE.y + 6.6, 0, 2, 2, 1.4, 0.2)]), plain(0x9c6a38, 0.8)));
  }

  /** The Bear Pit, the volatility disc, and the still water the Whale comes up through. */
  private pit(): void {
    const L = this.layers[0], hole = new THREE.Mesh(disc(PIT.x, PIT.y, PIT.r, 0.05, 48), new THREE.MeshBasicMaterial({ color: 0x080306 }));
    const cover = new THREE.CircleGeometry(PIT.r, 48); cover.rotateX(-Math.PI / 2);
    this.hatch = new THREE.Mesh(cover, new THREE.MeshStandardMaterial({ map: hatchTexture(), roughness: 0.6, metalness: 0.2, transparent: true })); this.hatch.position.set(sx(PIT.x), 0.07, sz(PIT.y)); this.hatch.receiveShadow = true;
    this.pitGlow = glow(0xff2440, 0.3); L.group.add(hole, this.hatch, new THREE.Mesh(hoop(PIT.x, PIT.y, PIT.r + 0.95, 0.13, 0.1, 60), this.pitGlow));
    const dg = new THREE.CircleGeometry(DISC.r, 48); dg.rotateX(-Math.PI / 2); this.disc = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ map: discTexture(), roughness: 0.35, metalness: 0.2 })); this.disc.position.set(sx(DISC.x), 0.06, sz(DISC.y)); this.disc.receiveShadow = true; L.group.add(this.disc);
    this.layers[POOL].group.add(new THREE.Mesh(hoop(DEEP_SPOT.x, DEEP_SPOT.y, DEEP_SPOT.r + 1.2, 0.12, 0.08, 60), this.rims.abyss));
  }

  /** Things that turn or swing. */
  private moving(): void {
    const L = this.layers[0], brass = () => new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 0.9, roughness: 0.3 });
    const sp = new THREE.BoxGeometry(4.6, 2.2, 0.14), bronze = new THREE.MeshStandardMaterial({ color: 0xc89a3c, metalness: 0.9, roughness: 0.3 });
    this.spinner = L.add(new THREE.Mesh(sp, [bronze, bronze, bronze, bronze, new THREE.MeshStandardMaterial({ map: labelTexture(['VOL'], 256, 130, '#04100c', GREEN, 116), roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: labelTexture(['VOL'], 256, 130, '#200509', RED, 116), roughness: 0.4 })])); this.spinner.position.set(sx(SPINNER.x), 1.7, sz(SPINNER.y));
    const flapMat = brass(), flaps = FLAPS.map(f => { const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1), g = new THREE.BoxGeometry(len, 1.5, 0.14); g.translate(len / 2, 1.65, 0); g.rotateY(Math.atan2(f.y2 - f.y1, f.x2 - f.x1)); g.translate(sx(f.x1), 0, sz(f.y1)); return g; }); L.add(new THREE.Mesh(mergeGeometries(flaps), flapMat));
    const len = Math.hypot(GATE.x2 - GATE.x1, GATE.y2 - GATE.y1), gg = new THREE.BoxGeometry(len, 1.7, 0.16); gg.translate(len / 2, -0.85, 0);
    this.gate = L.add(new THREE.Mesh(gg, brass())); this.gate.rotation.order = 'YXZ'; this.gate.rotation.y = Math.atan2(GATE.y2 - GATE.y1, GATE.x2 - GATE.x1); this.gate.position.set(sx(GATE.x1), 2.3, sz(GATE.y1));
    const p = this.plunger = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 12, 14), new THREE.MeshStandardMaterial({ color: 0xdde6ea, metalness: 1, roughness: 0.2 })); rod.rotation.x = Math.PI / 2; rod.position.z = 6.2;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.9, 18), plain(0xd8263d, 0.5)); tip.rotation.x = Math.PI / 2; tip.position.z = 0.45; p.add(rod, tip); p.position.set(sx(LANE_X), BALL_R, sz(PLUNGER_Y)); L.add(p);
    // The revolving door and the sonar sweep
    for (const r of ROTORS) {
      const g = new THREE.Group(), door = r.id === 'door', glassM = door ? new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide }) : glow(0x35ffc0, 1.3), frame = door ? brass() : metal(0x9ad8c8);
      const bars: THREE.BufferGeometry[] = [], panes: THREE.BufferGeometry[] = [];
      for (let i = 0; i < r.blades; i++) { const a = (i * Math.PI * 2) / r.blades, h = door ? 2.7 : 0.7; const b = new THREE.BoxGeometry(r.len, h, door ? 0.12 : 0.42); b.translate(r.len / 2, h / 2 + 0.25, 0); b.rotateY(a); panes.push(b); if (door) { const t = new THREE.BoxGeometry(r.len, 0.22, 0.34); t.translate(r.len / 2, 3, 0); t.rotateY(a); const e = new THREE.CylinderGeometry(0.28, 0.28, 3, 10); e.translate(r.len - 0.05, 1.5, 0); e.rotateY(a); bars.push(t, e); } }
      const hub = new THREE.CylinderGeometry(door ? 0.5 : 0.9, door ? 0.5 : 1, door ? 3.6 : 1.4, 18); hub.translate(0, door ? 1.8 : 0.7, 0); bars.push(hub);
      g.add(new THREE.Mesh(mergeGeometries(panes), glassM), new THREE.Mesh(mergeGeometries(bars), frame)); g.position.set(sx(r.x), 0, sz(r.y)); this.layers[r.floor].add(g); this.rotors.push(g);
    }
    // A brass canopy ring over the door's edge
    L.add(new THREE.Mesh(hoop(DOOR.x, DOOR.y, DOOR.len + 0.7, 0.14, 0.12, 48), brass()), false);
  }

  /** The Golden Bull: head down, horns out, facing the player. */
  private statue(): void {
    const gold = this.bullMat = new THREE.MeshStandardMaterial({ color: 0xffc24a, metalness: 1, roughness: 0.24, emissive: 0xff8a00, emissiveIntensity: 0.05, envMapIntensity: 1.5 }), ivory = plain(0xfff3d6, 0.35), eyes = glow(0xff2440, 1.4), g = this.bull;
    const ball = (to: THREE.Object3D, x: number, y: number, z: number, a: number, b: number, c: number, m: THREE.Material = gold) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), m); o.position.set(x, y, z); o.scale.set(a, b, c); to.add(o); return o; };
    const base = new THREE.Mesh(new THREE.CylinderGeometry(BULL.r, BULL.r, 1.1, 40), plain(0x2a2f38, 0.35)); base.position.y = 0.55; g.add(base); const trim = new THREE.Mesh(new THREE.TorusGeometry(BULL.r, 0.16, 8, 48), glow(NEON.gold, 1.2)); trim.rotation.x = Math.PI / 2; trim.position.y = 1.15; g.add(trim);
    ball(g, 0, 4, -0.9, 1.65, 1.6, 2.3); ball(g, 0, 4.9, 0.55, 1.75, 1.65, 1.5); ball(g, 0, 3.8, -2.5, 1.45, 1.45, 1.2);
    for (const [x, z] of [[-1, 1.1], [1, 1.1], [-0.95, -2.5], [0.95, -2.5]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.36, 2.6, 12), gold); l.position.set(x, 2.1, z); g.add(l); }
    const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 4.6, -3.4], [0.2, 5.9, -4], [0.9, 6.5, -3.4], [1.3, 6, -2.9]].map(p => new THREE.Vector3(p[0], p[1], p[2]))), 16, 0.16, 8), gold); g.add(tail);
    const h = this.bullHead; h.position.set(0, 4.5, 1.7); g.add(h); ball(h, 0, 0, 0.7, 1.05, 1, 1.3); ball(h, 0, -0.55, 1.75, 0.8, 0.62, 0.7);
    for (const s of [1, -1]) {
      const horn = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.8, 0.6, 0.5], [s * 1.9, 0.75, 0.7], [s * 2.35, 1.35, 1.35], [s * 2.1, 1.75, 2]].map(p => new THREE.Vector3(p[0], p[1], p[2]))), 16, 0.27, 9), ivory); h.add(horn); ball(h, s * 1.15, 0.2, 0.35, 0.5, 0.26, 0.3); ball(h, s * 0.62, 0.32, 1.62, 0.18, 0.18, 0.18, eyes);
    }
    const nose = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20), metal(0xe8eef0, 0.2)); nose.position.set(0, -0.95, 2.3); h.add(nose);
    g.position.set(sx(BULL.x), 0, sz(BULL.y)); this.layers[0].add(g);
  }

  /** The career portrait. Taller than it is wide, so it looks round from the player's angle. */
  private portrait(): void {
    const c = document.createElement('canvas'); c.width = c.height = 512; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = this.aniso;
    const g = new THREE.PlaneGeometry(14, 15.4); g.rotateX(-Math.PI / 2);
    this.face = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color: 0xd0d0d0, roughness: 0.6, transparent: true, envMapIntensity: 0.3 })); this.face.position.set(sx(CX), 0.04, sz(39.2)); this.face.receiveShadow = true; this.layers[0].group.add(this.face); this.drawPortrait(0);
  }
  private drawPortrait(rank: number): void {
    const map = this.face.material.map as THREE.CanvasTexture, g = (map.image as HTMLCanvasElement).getContext('2d')!;
    g.clearRect(0, 0, 512, 512); g.save(); g.translate(256, 256); g.scale(252, 252); portrait(g, rank); g.restore(); map.needsUpdate = true; this.faceRank = rank;
  }

  /* ---------- Reactions ---------- */
  hitBumper(i: number): void { this.bumpers[i].pulse = 1; }
  hitSling(i: number): void { this.slingPulse[i] = 1; }
  hitStand(id: string): void { const t = this.stands.find(s => s.id === id); if (t) t.pulse = 1; }
  hitBull(): void { this.bullPulse = 1; }
  chargeBull(): void { this.bullRage = 1; this.bullPulse = 1; }
  openGate(): void { this.gateOpen = 1; }

  update(game: Game, alpha: number, dt: number, level: (id: string, g: Game) => number): void {
    if (game.rank !== this.faceRank) { this.drawPortrait(game.rank); this.facePop = 1; }
    this.facePop = Math.max(0, this.facePop - dt * 2.5); this.face.scale.setScalar(1 - 0.35 * this.facePop ** 2);
    const w: World = game.world, t = game.time;
    w.flippers.forEach((f, i) => { const ice = f.frozen > 0 ? 0.9 : 0; this.flippers[i].rotation.y = (f.prevAngle + (f.angle - f.prevAngle) * alpha) * f.side; this.flipMats[i * 2].emissiveIntensity = ice; this.flipMats[i * 2 + 1].emissiveIntensity = ice; });
    for (const b of this.bumpers) { const p = b.pulse = Math.max(0, b.pulse - dt * 6); b.ring.material.emissiveIntensity = 1 + game.bumperLevel * 0.35 + p * 4; b.ring.position.y = 2.5 - p * 1.1; b.cap.scale.setScalar(1 + p * 0.09); }
    for (const s of this.stands) {
      s.pulse = Math.max(0, s.pulse - dt * 5); const n = idNumber(s.id), k = s.id[0], on = k === 'e' ? game.eps[n] : k === 'g' ? game.gold[n] : k === 'f' ? game.fomo[n] : k === 'i' ? game.ipo[n] : game.dark[n];
      s.mat.emissiveIntensity = (on ? 1.5 : 0.25) + s.pulse * 3;
    }
    for (let i = 0; i < 2; i++) { const p = this.slingPulse[i] = Math.max(0, this.slingPulse[i] - dt * 7); this.slingMats[i].emissiveIntensity = 0.12 + p * 2.4; }
    for (const c of this.drops) {
      const down = !w.byId.get(c.id)!.enabled; c.drop += ((down ? 1 : 0) - c.drop) * (1 - Math.exp(-dt * (down ? 16 : 10)));
      c.g.position.y = -c.depth * Math.max(0, (c.drop - 0.12) / 0.88); c.g.visible = c.drop < 0.985; const col = down ? c.down : c.up; c.mat.color.copy(col); c.mat.emissive.copy(col); c.mat.emissiveIntensity = down ? 2.2 : 0.6;
    }
    // The Bull stamps when he is hit, and glows when he has had enough
    this.bullPulse = Math.max(0, this.bullPulse - dt * 4); this.bullRage = Math.max(0, this.bullRage - dt * 0.7);
    const mad = game.bullHits / 4, lit = game.crashLit ? 0.5 + Math.sin(t * 9) * 0.4 : 0; this.bullMat.emissiveIntensity = 0.05 + mad * 0.18 + lit + this.bullRage * 0.9; this.bull.rotation.z = Math.sin(t * 60) * 0.05 * this.bullPulse; this.bull.rotation.y = Math.sin(t * 24) * 0.3 * this.bullRage; this.bullHead.rotation.x = 0.35 - this.bullPulse * 0.7 + Math.sin(t * 1.4) * 0.06;
    this.rotors.forEach((g, i) => { g.rotation.y = w.rotors[i].angle; });
    this.hollowMat.emissive.set(0xffb428); this.hollowMat.emissiveIntensity = game.secrets.knocks * 0.25;
    const b = game.boss, bear = b.active && b.def.species === 'bear';
    this.hatch.material.opacity += ((bear ? 0 : 1) - this.hatch.material.opacity) * Math.min(1, dt * 5); this.hatch.visible = this.hatch.material.opacity > 0.02;
    this.pitGlow.emissiveIntensity = bear ? (b.vulnerable ? 3 : 1.6 + Math.sin(t * 8) * 0.8) : 0.25; this.pitGlow.emissive.set(bear && b.vulnerable ? 0xffb428 : 0xff2440); this.disc.rotation.y = w.disc.angle;
    const ready: Record<string, boolean> = { fed: game.squeezeLit || game.sinkOpen, vault: game.mode === 'bankRun' ? game.jackpots.vault : game.vaultOpen, crane: game.crates.every(Boolean), helipad: game.ipoLit || (game.mode === 'ipoDay' && game.jackpots.helipad), abyss: game.abyssOpen || (game.mode === 'liquidity' && game.jackpots.abyss) };
    POCKETS.forEach((p, i) => { this.rims[p.id].emissiveIntensity = w.balls.some(q => q.mode === 'held' && q.pocket === i) ? 3 : ready[p.id] ? 1.7 + Math.sin(t * 9) : 0.6; }); this.vaultDoor.rotation.y += dt * (ready.vault ? 1.6 : 0);
    this.spinner.rotation.x = w.spinner.angle; this.gateOpen = Math.max(0, this.gateOpen - dt * 2.5); this.gate.rotation.x = -this.gateOpen * 1.2;
    this.plungerPos += (game.plunger * 3.6 - this.plungerPos) * (game.plungerHeld ? 1 : Math.min(1, dt * 45)); this.plunger.position.z = sz(PLUNGER_Y) + this.plungerPos;
    // Cabinet lighting follows the market
    const bull = game.market.state === 'bull', bad = game.market.state === 'bear';
    this.moodT.set(game.tilted ? 0x1a2226 : bull ? 0x16ff9a : bad ? 0xff2440 : NEON.outer); this.mood.lerp(this.moodT, (1 - Math.exp(-dt * 14)) * 0.4);
    for (const m of this.edges) { m.emissive.copy(this.mood); m.color.copy(this.mood); m.emissiveIntensity = bull || bad ? 1.7 + Math.sin(t * 5) * 0.5 : 1.15; }
    if (game.phase === 'attract') this.attractT += dt;
    const idle = game.phase === 'attract' || game.phase === 'over', dirty = [false, false, false];
    for (const n of this.inserts) {
      const target = idle ? (Math.sin(this.attractT * 2.6 - n.def.y * 0.09 + n.def.x * 0.05) > 0.35 ? 0.9 : 0) : level(n.def.id, game); n.k += (target - n.k) * Math.min(1, dt * 22);
      if (Math.abs(n.k - n.shown) < 0.004) continue;
      n.shown = n.k; this.ink.copy(n.on).multiplyScalar(0.09 + n.k * 1.5); const a = this.insertCol[n.layer]; for (let i = n.from; i < n.to; i++) a.setXYZ(i, this.ink.r, this.ink.g, this.ink.b); dirty[n.layer] = true;
    }
    dirty.forEach((d, i) => { if (d) this.insertCol[i].needsUpdate = true; });
  }
}
function flipWinding(g: THREE.BufferGeometry): void {
  const p = g.attributes.position as THREE.BufferAttribute, t = [0, 0, 0];
  if (g.index) return;
  for (let i = 0; i < p.count; i += 3) { t[0] = p.getX(i); t[1] = p.getY(i); t[2] = p.getZ(i); p.setXYZ(i, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, t[0], t[1], t[2]); }
  g.computeVertexNormals();
}
