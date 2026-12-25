import { DARKPOOL, DEEP_SPOT, FLOOR_Z, NEST, PAIRS, PENTHOUSE, PIT, POOL, ROOF, ROOFTOP, STREET, TRADING, type Zone } from '../table/layout';
import type { World } from '../physics/world';
import type { Rng } from '../rng';

export type Attack = 'paper' | 'shields' | 'stomp' | 'short' | 'dive' | 'gust';
export type Species = 'bear' | 'whale' | 'swan';
/** Where a boss lives: his floor, his spot, how far he sways, and the solid shape he uses. */
export interface Lair { zone: Zone; floor: number; x: number; y: number; sway: number; solid: string }
export const LAIRS: Record<Species, Lair> = {
  bear: { zone: PENTHOUSE, floor: STREET, ...PIT, solid: 'bossPit' },
  whale: { zone: DARKPOOL, floor: POOL, ...DEEP_SPOT, solid: 'bossDeep' },
  swan: { zone: ROOFTOP, floor: ROOF, ...NEST, solid: 'bossNest' },
};
export interface BossDef {
  name: string; intro: string; taunt: string; news: string;
  species: Species;
  hp: number; reward: number;
  /** Size on the table, and his body and eye colours. */
  scale: number; fur: number; eyes: number;
  /** Seconds between attacks, sideways speed, and how many papers he throws at once. */
  gap: number; speed: number; papers: number;
  attacks: Attack[];
}
export const BOSSES: BossDef[] = [
  { name: 'The Dip', species: 'bear', intro: 'A young bear climbs out of the pit', taunt: 'He throws margin calls. Flip to bat them back.', news: 'MARKETS DIP as something stirs in the Bear Pit',
    hp: 18, reward: 2_500_000, scale: 0.92, fur: 0x8a5a34, eyes: 0xffbe3d, gap: 6.5, speed: 0.7, papers: 1, attacks: ['paper'] },
  { name: 'The Whale', species: 'whale', intro: 'Something vast surfaces in the Dark Pool', taunt: 'He dives out of reach. The Fed drops you down to him.', news: 'WHALE ALERT: one enormous order moves the entire Dark Pool',
    hp: 26, reward: 5_000_000, scale: 1, fur: 0x2f5f8c, eyes: 0x7fe0ff, gap: 5.8, speed: 0.6, papers: 1, attacks: ['dive', 'paper', 'stomp'] },
  { name: 'The Big Short', species: 'bear', intro: 'He has bet against you personally', taunt: 'Break his PUT wall, and win your money back.', news: 'THE BIG SHORT enters the building, asks for your position size',
    hp: 34, reward: 10_000_000, scale: 1.14, fur: 0x4d5a68, eyes: 0x58b8ff, gap: 5.5, speed: 0.95, papers: 2, attacks: ['paper', 'shields', 'paper', 'short'] },
  { name: 'The Black Swan', species: 'swan', intro: 'Nobody could have seen this coming', taunt: 'She blows the ball about. Climb to the Rooftop.', news: 'BLACK SWAN LANDS on roof, risk models quietly deleted',
    hp: 42, reward: 20_000_000, scale: 1, fur: 0x17141f, eyes: 0xff2440, gap: 5, speed: 1.25, papers: 2, attacks: ['gust', 'paper', 'short', 'gust', 'paper'] },
  { name: 'The Great Bear', species: 'bear', intro: 'The end of every bull run', taunt: 'Everything you have. Now.', news: 'THE GREAT BEAR WAKES. Exchanges advise hiding.',
    hp: 70, reward: 50_000_000, scale: 1.36, fur: 0x2a1418, eyes: 0xff2440, gap: 4.6, speed: 1.15, papers: 3, attacks: ['paper', 'stomp', 'shields', 'paper', 'short', 'stomp'] },
];

/** Seconds of warning before each attack lands. */
export const WINDUP: Record<Attack, number> = { paper: 0.8, shields: 0.7, stomp: 1.1, short: 0.9, dive: 0.7, gust: 0.9 };
/** A flip in the last moments of a paper's flight bats it back. */
export const PARRY = 0.38;
/** Seconds a whale stays under, and a gust blows. */
const UNDER = 3.2, BLOW = 1.8;
const FREEZE = 2.6, RISE = 2.4, DIE = 2.6;

/** A margin call on its way to a flipper, or batted back at the boss. Heights are measured from the street. */
export interface Paper { x: number; y: number; z: number; sx: number; sy: number; sz: number; flipper: number; t: number; time: number; back: boolean; live: boolean; id: number }

/** Tells the rules what the bear just did. */
export type BossEmit = (name: 'ready' | 'wind' | 'throw' | 'shields' | 'stomp' | 'short' | 'dive' | 'surface' | 'gust' | 'shortLost' | 'frozen' | 'parry' | 'paperHit' | 'shredded' | 'phase' | 'dying' | 'dead', x: number, y: number) => void;

/**
 * A boss. Bears live in the pit in the Penthouse, the Whale in the Dark Pool and the Black Swan on the
 * Rooftop. Each sways from side to side and takes turns through his list of attacks, each with a clear warning. Right after an attack
 * he is open, and hits count double.
 */
export class Boss {
  state: 'off' | 'rise' | 'fight' | 'die' = 'off';
  index = 0;
  hp = 0;
  x: number = PIT.x; y: number = PIT.y;
  /** Seconds in the current state. */
  t = 0;
  /** 0 in the pit, 1 fully out. */
  up = 0;
  wind: { a: Attack; left: number } | null = null;
  /** Seconds left in which hits count double. */
  open = 0;
  stun = 0;
  /** Seconds the Whale has left under water, and the wind the Swan is blowing. */
  under = 0; blow = 0; wind2 = 0;
  /** 1 right after a hit, fading to 0. */
  flinch = 0;
  papers: Paper[] = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, flipper: 0, t: 0, time: 1, back: false, live: false, id: 0 }));
  /** Money The Big Short is holding, and the seconds left to win it back. */
  pot = 0; potLeft = 0;
  private sway = 0; private next = 3; private turn = 0; private cool = 0; private shieldT = 0; private thrown = 0;

  constructor(private rng: Rng) {}
  get def(): BossDef { return BOSSES[this.index]; }
  get lair(): Lair { return LAIRS[this.def.species]; }
  get active(): boolean { return this.state !== 'off'; }
  get fighting(): boolean { return this.state === 'fight'; }
  /** 0, 1 or 2: he speeds up as he loses health. */
  get phase(): number { const f = this.hp / this.def.hp; return f > 2 / 3 ? 0 : f > 1 / 3 ? 1 : 2; }
  get vulnerable(): boolean { return this.open > 0 || this.stun > 0; }

  wake(index: number): void {
    this.index = index; this.hp = BOSSES[index].hp; this.state = 'rise'; this.t = 0; this.up = 0; this.sway = 0; this.next = 3; this.turn = 0;
    this.x = this.lair.x; this.y = this.lair.y; this.calm();
  }
  sleep(world: World): void { this.state = 'off'; this.up = 0; this.calm(); this.unblock(world); }
  /** Between balls he heals a little and drops whatever he was doing. */
  rest(world: World): void {
    if (!this.fighting) return;
    if (this.under > 0) world.setEnabled(this.lair.solid, true);
    this.hp = Math.min(this.def.hp, this.hp + Math.ceil(this.def.hp * 0.12)); this.calm(); this.next = 4;
    world.setEnabled('shield', false);
  }
  private calm(): void {
    this.wind = null; this.open = this.stun = this.flinch = this.pot = this.potLeft = this.cool = this.shieldT = this.under = this.blow = 0;
    for (const p of this.papers) p.live = false;
  }
  private unblock(world: World): void { for (const l of Object.values(LAIRS)) world.setEnabled(l.solid, false); world.setEnabled('shield', false); }

  /** Takes a hit. Returns the damage done, or 0 if he was not vulnerable to it. */
  hurt(n: number, world: World, emit: BossEmit): number {
    if (!this.fighting) return 0;
    if (this.under > 0) n = Math.ceil(n / 2);
    const before = this.phase, dmg = Math.min(this.hp, this.vulnerable ? n * 2 : n);
    this.hp -= dmg; this.flinch = 1;
    if (this.hp <= 0) {
      this.state = 'die'; this.t = 0; this.calm(); this.unblock(world); emit('dying', this.x, this.y);
    } else if (this.phase !== before) { this.next = Math.min(this.next, 1); emit('phase', this.x, this.y); }
    return dmg;
  }
  /** A direct hit from the ball. Several touches in one bounce count once. */
  touch(world: World, emit: BossEmit): number {
    if (this.cool > 0) return 0;
    this.cool = 0.22;
    return this.hurt(1, world, emit);
  }

  /** live is false while no ball is in play, so he waits politely. */
  step(dt: number, world: World, live: boolean, emit: BossEmit): void {
    if (this.state === 'off') return;
    this.t += dt; this.flinch = Math.max(0, this.flinch - dt * 4);
    if (this.cool > 0) this.cool -= dt;
    if (this.state === 'rise') {
      this.up = Math.min(1, this.t / RISE);
      if (this.up >= 1) { this.state = 'fight'; this.t = 0; world.byId.get(this.lair.solid)!.moveTo(this.x, this.y); world.setEnabled(this.lair.solid, true); emit('ready', this.x, this.y); }
      return;
    }
    if (this.state === 'die') {
      this.up = Math.max(0, 1 - Math.max(0, this.t - 1.2) / (DIE - 1.2));
      if (this.t >= DIE) { this.state = 'off'; emit('dead', this.x, this.y); }
      return;
    }
    const rage = 1 + this.phase * 0.25;
    if (this.open > 0) this.open -= dt;
    if (this.stun > 0) this.stun -= dt;
    else {
      this.sway += dt * this.def.speed * rage * (this.wind ? 0.25 : 1);
      const l = this.lair;
      this.x = l.x + Math.sin(this.sway) * l.sway; this.y = l.y + Math.sin(this.sway * 2) * (l.floor === ROOF ? 3 : 0.8);
      world.byId.get(l.solid)!.moveTo(this.x, this.y);
    }
    if (this.under > 0 && (this.under -= dt) <= 0) {
      // Never comes up through a ball
      if (world.balls.some(b => b.floor === this.lair.floor && Math.hypot(b.x - this.x, b.y - this.y) < 7)) this.under = 0.1;
      else { this.under = 0; this.open = 2.2; world.setEnabled(this.lair.solid, true); emit('surface', this.x, this.y); }
    }
    if (this.blow > 0) { this.blow -= dt; for (const b of world.balls) if (b.mode === 'free' && b.zone === this.lair.zone) b.vx += this.wind2 * dt; }
    this.stepPapers(dt, world, emit);
    if (this.potLeft > 0 && live && (this.potLeft -= dt) <= 0) { this.pot = 0; emit('shortLost', this.x, this.y); }
    if (this.shieldT > 0 && (this.shieldT -= dt) <= 0) world.setEnabled('shield', false);
    if (!live || this.stun > 0) return;
    if (this.wind) {
      if ((this.wind.left -= dt) > 0) return;
      const a = this.wind.a; this.wind = null; this.open = 1.6; this.next = (this.def.gap / rage) * (0.85 + this.rng.next() * 0.3);
      this.attack(a, world, emit);
    } else if ((this.next -= dt) <= 0) {
      const list = this.def.attacks, a = list[this.turn++ % list.length];
      this.wind = { a, left: WINDUP[a] }; emit('wind', this.x, this.y);
    }
  }

  private attack(a: Attack, world: World, emit: BossEmit): void {
    if (a === 'paper') {
      // He aims at whichever flippers are guarding the lowest ball.
      const home = this.lair.zone, low = world.balls.some(b => b.mode === 'free' && b.zone === TRADING), here = world.balls.some(b => b.mode === 'free' && b.zone === home);
      const pair = PAIRS[low && !(here && home !== PENTHOUSE) ? TRADING : home], z = FLOOR_Z[this.lair.floor];
      const n = Math.min(this.def.papers, 1 + this.phase), first = this.rng.int(2);
      for (let i = 0; i < n; i++) {
        const p = this.papers.find(q => !q.live); if (!p) break;
        p.live = true; p.back = false; p.id = ++this.thrown; p.flipper = pair[(first + i) % 2]; p.time = (pair[0] === 0 ? 2.4 : 1.5) + i * 0.75; p.t = 0;
        p.x = p.sx = this.x; p.y = p.sy = this.y - 3; p.z = p.sz = z + 5;
      }
      emit('throw', this.x, this.y - 3);
    } else if (a === 'shields') {
      if (world.resetTargets('shield')) { this.shieldT = 14; emit('shields', this.x, this.y - 6); }
    } else if (a === 'stomp') {
      for (const b of world.balls) if (b.mode === 'free' && b.zone === this.lair.zone) { b.vx += (this.rng.next() - 0.5) * 120; b.vy += 20 + this.rng.next() * 40; }
      emit('stomp', this.x, this.y);
    } else if (a === 'dive') { this.under = UNDER; this.open = 0; world.setEnabled(this.lair.solid, false); emit('dive', this.x, this.y);
    } else if (a === 'gust') { this.blow = BLOW; this.wind2 = (this.rng.next() < 0.5 ? -1 : 1) * 150; emit('gust', this.x, this.y);
    } else emit('short', this.x, this.y);
  }

  private stepPapers(dt: number, world: World, emit: BossEmit): void {
    for (const p of this.papers) {
      if (!p.live) continue;
      p.t += dt;
      if (p.back) {
        const dx = this.x - p.x, dy = this.y - p.y, d = Math.hypot(dx, dy), s = 130 * dt;
        const tz = FLOOR_Z[this.lair.floor] + 5; p.z += (tz - p.z) * Math.min(1, dt * 3);
        if (d < 3.5) { p.live = false; emit('paperHit', p.x, p.y); continue; }
        p.x += (dx / d) * s; p.y += (dy / d) * s;
        continue;
      }
      const f = world.flippers[p.flipper], k = Math.min(1, p.t / p.time);
      const tx = f.x + f.side * 4, ty = f.y + 1.2;
      p.x = p.sx + (tx - p.sx) * k; p.y = p.sy + (ty - p.sy) * k; p.z = p.sz + (FLOOR_Z[f.def.floor] + 2 - p.sz) * k + Math.sin(k * Math.PI) * 6;
      if (p.time - p.t < PARRY && f.omega > 4) { p.back = true; emit('parry', p.x, p.y); continue; }
      if (world.balls.some(b => b.mode === 'free' && k > 0.15 && Math.abs(b.z - p.z) < 9 && Math.abs(b.x - p.x) < 2.6 && Math.abs(b.y - p.y) < 2.6)) { p.live = false; emit('shredded', p.x, p.y); continue; }
      if (p.t >= p.time) { p.live = false; f.frozen = FREEZE; emit('frozen', f.x + f.side * 4, f.y); }
    }
  }
}
