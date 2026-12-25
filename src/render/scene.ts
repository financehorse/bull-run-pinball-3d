import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DIVES, MAX_BALLS, type Game } from '../rules/game';
import type { Rail, World } from '../physics/world';
import { BALL_R, FLOOR_Z, idNumber, POOL, ROOF, STREET, type Zone } from '../table/layout';
import { SHOTS, type Shot } from '../rules/types';
import type { CameraSetting } from '../save';
import { PARRY, type Paper } from '../rules/boss';
import { labelTexture } from './art';
import { Board } from './board';
import { BossModels } from './boss';
import { Rig } from './camera';
import { ChartBoard, GREEN } from './chart';
import { Effects } from './effects';
import { pixelRatio, plainGraphics, resolve } from './quality';
import { Scenery } from './scenery';
import { sx, sz } from './space';
import { buildTracks, Frame, windows } from './tracks';

export { sx, sz };

/** Puts the whole game on screen: three floors, the city, the bosses, the balls and the camera. */
export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  rig = new Rig();
  fx: Effects;
  chart = new ChartBoard();
  board: Board; scenery: Scenery;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private level = 0; private samples = 0; private graphics = plainGraphics();
  private w = 0; private h = 0; private scale = 1;
  private key!: THREE.DirectionalLight; private shadowWide = false;
  private balls: THREE.Mesh[] = []; private chrome!: THREE.MeshStandardMaterial;
  private bosses = new BossModels(); private papers: THREE.Mesh[] = []; private rings: THREE.Mesh[] = [];
  private frames: Frame[]; private v = new THREE.Vector3(); private clock = 0;
  readonly canvas: HTMLCanvasElement;

  constructor(host: HTMLElement, rails: Rail[]) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.canvas = this.renderer.domElement;
    host.appendChild(this.canvas);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(0x05090f); this.scene.fog = new THREE.Fog(0x070d16, 330, 760);
    this.environment(); this.lights();
    this.frames = rails.map(r => new Frame(r));
    const holes = windows(rails), always = new THREE.Group();
    this.board = new Board(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), holes);
    this.scenery = new Scenery(this.chart, this.board.layers[STREET]);
    buildTracks(rails, this.frames, this.board.layers, always);
    for (const l of this.board.layers) { l.seal(); this.scene.add(l.group); }
    this.scene.add(this.scenery.group, always); for (const m of this.bosses.all) this.scene.add(m.group);
    this.chrome = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, metalness: 1, roughness: 0.07, envMapIntensity: 2.3 }); const bg = new THREE.SphereGeometry(BALL_R, 40, 28);
    for (let i = 0; i < MAX_BALLS; i++) { const b = new THREE.Mesh(bg, this.chrome); b.castShadow = true; b.visible = false; this.scene.add(b); this.balls.push(b); }
    const paper = labelTexture(['MARGIN', 'CALL'], 256, 320, '#fff4f2', '#c4152c', 84), pg = new THREE.PlaneGeometry(3.4, 4.2), rg = new THREE.RingGeometry(0.88, 1, 40); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: paper, side: THREE.DoubleSide })), q = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xff2440, transparent: true, depthWrite: false }));
      m.visible = q.visible = false; m.castShadow = true; q.renderOrder = 5; this.scene.add(m, q); this.papers.push(m); this.rings.push(q);
    }
    this.fx = new Effects(this.scene);
  }
  get camera(): THREE.PerspectiveCamera { return this.rig.camera; }
  get cameraMode(): CameraSetting { return this.rig.mode; }
  set cameraMode(m: CameraSetting) { this.rig.mode = m; }

  /* ---------- Set-up ---------- */
  /** A studio of coloured light strips, so the chrome ball has something to reflect. */
  private environment(): void {
    const s = new THREE.Scene(); s.background = new THREE.Color(0x0a1318);
    const strip = (c: number, k: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    strip(0xffffff, 9, 0, 10, 2, 7, 2.2); strip(0xe8f4ff, 5, 0, 7, -8, 10, 1.6);
    strip(0x16d98a, 5, -10, 4, 0, 9, 1.8); strip(0xff3f55, 5, 10, 4, 0, 9, 1.8); strip(0xffc766, 3, 0, 4, 10, 8, 1.4);
    const p = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = p.fromScene(s, 0.02).texture;
    this.scene.environmentIntensity = 0.55;
    p.dispose();
  }
  private lights(): void {
    this.scene.add(new THREE.HemisphereLight(0xd8ecff, 0x16302e, 1.25));
    const k = this.key = new THREE.DirectionalLight(0xfff4e2, 2.3);
    k.position.set(-30, 110, 36); k.target.position.set(0, 0, 0);
    k.shadow.mapSize.set(2048, 2048);
    const c = k.shadow.camera; c.left = -62; c.right = 62; c.top = 66; c.bottom = -66; c.near = 10; c.far = 260;
    k.shadow.bias = -0.0006; k.shadow.normalBias = 0.05; k.shadow.radius = 2.5;
    k.castShadow = true; this.scene.add(k, k.target);
  }
  /* ---------- Size and quality ---------- */
  resize(w: number, h: number): void {
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    this.applySize(); this.rig.resize(this.w / this.h);
  }
  private applySize(): void {
    const own = resolve(this.level, this.graphics).resolution, dpr = window.devicePixelRatio || 1;
    const pr = own ? dpr * own : pixelRatio(this.level, dpr, this.w, this.h) * this.scale;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false);
    this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
    if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(this.w, this.h); }
    this.fx.points.material.uniforms.scale.value = (this.h * pr) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
  /** Applies a preset level with the player's own choices on top. Returns true if shaders must be compiled again: call warmUp. */
  setQuality(level: number, scale = 1, graphics = this.graphics): boolean {
    this.level = level; this.scale = scale; this.graphics = { ...graphics };
    const q = resolve(level, graphics), key = this.key;
    this.fx.amount = q.sparks;
    // Every preset uses the same lights, shadows and output path, so stepping down on a slow machine never
    // recompiles the table's shaders. That would freeze the game in the middle of a ball.
    // Only turning shadows off or on by hand does, and that happens in a menu.
    const recompile = key.castShadow !== q.shadows > 0;
    key.castShadow = q.shadows > 0;
    if (q.shadows && key.shadow.mapSize.x !== q.shadows) { key.shadow.mapSize.set(q.shadows, q.shadows); key.shadow.map?.dispose(); key.shadow.map = null; }
    const old = this.composer, oldBloom = this.bloom;
    const rebuild = !old || this.samples !== q.samples || !!oldBloom !== q.bloom > 0;
    if (rebuild) {
      this.samples = q.samples;
      this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.samples }));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = null;
      if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), q.bloom, 0.42, 1.0); this.composer.addPass(this.bloom); }
      this.composer.addPass(new OutputPass());
    }
    if (this.bloom) this.bloom.strength = q.bloom;
    if (this.w) { this.applySize(); this.composer!.render(); }
    if (rebuild) { old?.dispose(); oldBloom?.dispose(); }
    return recompile;
  }
  /** 0 to 1, with 0.5 as designed. */
  setBrightness(v: number): void { this.renderer.toneMappingExposure = 1.05 * 2 ** ((v - 0.5) * 2); }
  /** Moves the light with the camera, so its shadows stay sharp wherever the ball is. */
  private aimLight(): void {
    const k = this.key, l = this.rig.look, wide = this.rig.wide, c = k.shadow.camera;
    if (wide !== this.shadowWide) { this.shadowWide = wide; c.left = wide ? -86 : -62; c.right = -c.left; c.top = wide ? 142 : 66; c.bottom = -c.top; c.updateProjectionMatrix(); }
    // Whole steps only, or the edges of the shadows would crawl
    const step = 4, x = Math.round(l.x / step) * step, z = Math.round(l.z / step) * step, y = l.y;
    k.target.position.set(x, y, z); k.position.set(x - 30, y + 110, z + 36); k.target.updateMatrixWorld();
  }
  /** Compiles every shader up front so nothing hitches during play. */
  warmUp(game: Game): void {
    for (const b of this.balls) b.visible = true;
    // Everything that is normally hidden has to be seen once, or its shaders would compile in the middle of a fight.
    for (const m of this.bosses.all) { m.group.visible = true; m.group.traverse(o => { o.visible = true; }); } for (const m of [...this.papers, ...this.rings]) m.visible = true;
    for (const l of this.board.layers) l.set(0.5); this.scenery.group.traverse(o => { o.visible = true; });
    this.renderer.compile(this.scene, this.camera); this.render();
    this.fx.burst(0, 1, 0, GREEN, 4, 5);
    for (const l of this.board.layers) l.set(l === this.board.layers[this.rig.floor] ? 1 : 0);
    this.update(game, 1, 0.016, 1); this.renderer.compile(this.scene, this.camera); this.render();
  }

  /* ---------- Every frame ---------- */
  update(game: Game, alpha: number, dt: number, shake: number): void {
    const w = game.world, t = game.time, boss = game.boss; this.clock += dt;
    for (let i = 0; i < MAX_BALLS; i++) {
      const m = this.balls[i], b = w.balls[i];
      m.visible = !!b; if (!b) continue;
      const jump = Math.abs(b.x - b.px) + Math.abs(b.y - b.py) > 3, a = jump ? 1 : alpha, p = m.position;
      p.set(sx(b.px + (b.x - b.px) * a), b.pz + (b.z - b.pz) * a, sz(b.py + (b.y - b.py) * a));
      if (b.mode === 'rail') this.frames[b.rail].ball(b.s, w.rails[b.rail].def.look === 'tunnel', p); else p.y += BALL_R;
    }
    this.chrome.color.set(game.secrets.all ? 0xffc23a : 0xf4f8fb);
    // A waking or dying boss gets the camera, as long as nobody is about to drain.
    const show: Zone | -1 = game.phase !== 'attract' && game.phase !== 'over' && (boss.state === 'rise' || boss.state === 'die') ? boss.lair.zone : -1;
    this.rig.follow(game, dt, show); this.aimLight();
    const floor = this.rig.floor, L = this.board.layers, k = 1 - Math.exp(-dt * 7), fade = (f: number, on: boolean) => { const v = L[f].fade.value; L[f].set(on ? Math.min(1, v + (1.02 - v) * k) : Math.max(0, v + (-0.02 - v) * k)); };
    fade(STREET, floor !== POOL); fade(ROOF, floor === ROOF); fade(POOL, floor === POOL);
    this.board.update(game, alpha, dt, lightLevel);
    this.bosses.update(boss, sx(boss.x), FLOOR_Z[boss.lair.floor], sz(boss.y), t, dt);
    // Nothing on a hidden floor should show through
    if (boss.lair.floor === ROOF && floor !== ROOF) this.bosses.swan.group.visible = false; if (boss.lair.floor === POOL && floor !== POOL) this.bosses.whale.group.visible = false; if (boss.lair.floor === STREET && floor === POOL) this.bosses.bear.group.visible = false;
    boss.papers.forEach((p, i) => this.updatePaper(p, this.papers[i], this.rings[i], w, t));
    this.scenery.update(game, this.clock, dt, floor);
    this.chart.update(game.market, performance.now() / 1000);
    this.fx.update(dt, shake);
    const c = this.camera; c.position.set(this.rig.base.x + this.fx.shakeX, this.rig.base.y, this.rig.base.z + this.fx.shakeY); c.updateMatrixWorld();
  }
  /** A paper tumbles in, with a ring closing on the flipper it is aimed at. The ring turns gold when it is time to flip. */
  private updatePaper(p: Paper, m: THREE.Mesh, ring: THREE.Mesh, w: World, t: number): void {
    m.visible = p.live; ring.visible = p.live && !p.back;
    if (!p.live) return;
    m.position.set(sx(p.x), p.z, sz(p.y)); m.rotation.set(-0.95 + Math.sin(t * 5) * 0.2, Math.sin(t * 4) * 0.35, p.back ? t * 22 : Math.sin(t * 6) * 0.25);
    const f = w.flippers[p.flipper], left = p.time - p.t, mat = ring.material as THREE.MeshBasicMaterial;
    ring.position.set(sx(f.x + f.side * 4), FLOOR_Z[f.def.floor] + 3.4, sz(f.y)); ring.scale.setScalar(2.2 + Math.max(0, Math.min(1.1, left)) * 3.6); ring.visible = !p.back && left < 1.1; mat.color.set(left < PARRY ? 0xffd040 : 0xff2440); mat.opacity = Math.min(1, 1.3 - left * 0.4);
  }
  render(): void { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
  /** Screen position of a table point, for floating score text. */
  project(x: number, y: number, z: number, out: { x: number; y: number }): void {
    this.v.set(sx(x), z, sz(y)).project(this.camera);
    out.x = (this.v.x * 0.5 + 0.5) * this.w; out.y = (0.5 - this.v.y * 0.5) * this.h;
  }
  dispose(): void { this.composer?.dispose(); this.renderer.dispose(); this.canvas.remove(); }
}

/** Brightness 0..1 for each playfield light. */
export function lightLevel(id: string, g: Game): number {
  const blink = Math.sin(g.time * 11) > 0 ? 1 : 0, slow = Math.sin(g.time * 5) > -0.2 ? 1 : 0.15;
  if (g.tilted) return 0;
  const num = idNumber(id);
  if ((SHOTS as readonly string[]).includes(id)) {
    const s = id as Shot;
    if (g.swan?.shot === s) return blink;
    if (g.multiball && g.jackpots[s]) return blink;
    if (s === 'vault' && g.vaultOpen) return blink;
    if (s === 'rampR' && g.market.state === 'bear') return blink;
    if (s === 'fed' && (g.squeezeLit || g.sinkOpen)) return g.squeezeLit ? blink : slow;
    if (s === 'helipad' && g.ipoLit) return blink;
    if (s === 'abyss' && g.abyssOpen) return slow;
    if (s === 'bull' && g.crashLit) return blink;
    if (s === 'crane' && g.crates.every(Boolean)) return blink;
    return g.isLit(s) ? slow : 0;
  }
  if (id === 'station') return lightLevel('subway', g);
  if (id.startsWith('ipo')) return g.ipo[num] ? 1 : g.isLit('ipo') ? slow * 0.7 : slow * 0.3;
  if (id.startsWith('dark')) return g.dark[num] ? 1 : g.isLit('dark') ? slow * 0.7 : slow * 0.3;
  if (id.startsWith('fomo')) return g.fomo[num] ? 1 : g.isLit('fomo') ? slow * 0.7 : slow * 0.25;
  if (id.startsWith('crate')) return g.crates[num] ? 1 : slow * 0.4;
  if (id.startsWith('crash')) return g.crashLit ? blink : g.crash[num] ? 1 : g.rover === num ? 0.85 : 0;
  if (id.startsWith('slot')) return slow * 0.6;
  if (id.startsWith('depth')) return g.mode === 'liquidity' || g.dives > num ? 1 : g.abyssOpen && num === Math.min(g.dives, DIVES - 1) ? blink : 0;
  if (id.startsWith('lane')) return g.lanes[num] ? 1 : g.skillLive && g.skillLane === num ? blink : 0;
  if (id.startsWith('eps')) return g.eps[num] ? 1 : g.isLit('eps') ? slow * 0.7 : 0;
  if (id.startsWith('candle')) return g.candles[num] ? 1 : g.isLit('candles') ? slow * 0.6 : 0;
  if (id.startsWith('gold')) return g.gold[num] ? 1 : g.mode === 'bankRun' ? blink : g.isLit('gold') || !g.vaultOpen ? slow * 0.5 : 0;
  if (id.startsWith('call')) return g.expiry > 0 ? blink : g.options[num] ? 1 : slow * 0.35;
  if (id.startsWith('put')) return g.expiry > 0 ? blink : g.options[num + 2] ? 1 : slow * 0.35;
  if (id.startsWith('lock')) return g.mode === 'bankRun' || g.locks > num ? 1 : g.vaultOpen && g.locks === num ? blink : 0;
  if (id.startsWith('lev')) return g.leverage > num ? 1 : 0;
  if (id.startsWith('rank')) { const i = +id.slice(4); return i < g.rank ? 1 : i === g.rank ? slow : 0; }
  if (id === 'bailL') return g.world.kickback.L ? 1 : 0;
  if (id === 'bailR') return g.world.kickback.R ? 1 : 0;
  if (id === 'save') return g.phase === 'ready' || g.saveLeft > 4 ? slow : g.saveLeft > 0 ? blink : 0;
  if (id === 'squeeze') return g.mode === 'squeeze' || g.squeezeLit ? blink : 0;
  return 0;
}
