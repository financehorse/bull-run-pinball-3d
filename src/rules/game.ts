import { Rng } from '../rng';
import { CRASH, CX, FLOOR_Z, SLOT_X, TRADING, ZONE_NAMES, type Zone } from '../table/layout';
import { DT, World, type WorldEvent } from '../physics/world';
import { Market } from './market';
import { Boss, BOSSES, LAIRS, type BossEmit } from './boss';
import { BOSS_STAGES, LAST, MISSIONS, SINK_STAGE, SQUEEZE_STAGE, type MissionState } from './missions';
import { MODES, type ModeId } from './modes';
import { LEVERAGE, PAY, RANKS, money, shortMoney } from './scoring';
import { Secrets } from './secrets';
import { jackpots, SHOTS, SHOT_NAMES, SHOT_ZONE, type Jackpots, type Lamp, type Shot } from './types';

export type Phase = 'attract' | 'ready' | 'play' | 'bonus' | 'over';

/** Things the graphics, sound and interface react to. */
export type Fx =
  | { t: 'world'; ev: WorldEvent }
  | { t: 'score'; amount: number; x: number; y: number; z: number }
  | { t: 'banner'; title: string; sub: string; tone: 'green' | 'red' | 'gold' }
  | { t: 'news'; text: string }
  | { t: 'cue'; name: string; n?: number }
  | { t: 'boss'; name: Parameters<BossEmit>[0]; x: number; y: number; z: number }
  | { t: 'secret'; id: string }
  | { t: 'damage'; n: number; crit: boolean; x: number; y: number; z: number };

const BALL_SAVE = 10;
const AUTO_POWER = 0.95;
/** A second shot this soon after the last one is a combo. */
const COMBO_TIME = 5.5;
const EXPIRY_TIME = 20;
/** Deposits needed for a Bank Run, and dives for a Liquidity Event. */
export const LOCKS = 3, DIVES = 2;
/** Bull hits for one charge, and seconds each C-R-A-S-H letter stays lit. */
export const CHARGE = 4;
const ROVE = 0.9;

export class Game {
  world: World;
  market: Market;
  rng: Rng;
  fx: Fx[] = [];
  phase: Phase = 'attract';
  time = 0;
  score = 0;
  ball = 0;
  extraBalls = 0;
  rank = 0;
  mission: MissionState = { count: 0, mask: 0 };
  finales = 0;
  leverage = 0;
  lanes = [false, false, false, false];
  eps = [false, false, false];
  candles = [false, false, false, false, false];
  gold = [false, false, false, false];
  /** CALL, CALL, PUT, PUT. */
  options = [false, false, false, false];
  vaultOpen = false;
  locks = 0;
  vaultPot: number = PAY.vaultPot;
  refill = 0;
  ipo = [false, false, false];
  dark = [false, false, false, false];
  fomo = [false, false, false, false];
  crash = [false, false, false, false, false];
  /** Which C-R-A-S-H letter is lit. */
  rover = 0;
  crates = [false, false, false];
  /** The Helipad is ready for IPO Day, the Abyss for a dive, the Bull for a Flash Crash, and the Fed's trapdoor is open. */
  ipoLit = false; abyssOpen = false; crashLit = false; sinkOpen = false;
  dives = 0;
  bullHits = 0;
  crashPay = 0;
  secrets = new Secrets(this);
  /** Where each ball was last seen, and the district of the newest arrival. */
  private zones = new Map<number, Zone>();
  /** Options Expiry: seconds left, and what each hit pays. */
  expiry = 0; expiryPay = 0;
  combo = 0; comboLeft = 0;
  boss: Boss;
  /** Set when playing a boss on its own from the menu. Nothing is recorded. */
  practice = false;
  practiceWon = false;
  bumperHits = 0;
  bumperLevel = 0;
  breakouts = 0;
  squeezeLit = false;
  mode: '' | ModeId = '';
  jackpots: Jackpots = jackpots();
  saveLeft = 0;
  skillLane = 0;
  skillLive = false;
  swan: { shot: Shot; left: number } | null = null;
  tilted = false;
  /** 0..3; a warning at 2, tilt past 3. */
  tilt = 0;
  bonus = { count: 0, mult: 1, total: 0, left: 0 };
  message = 'Press Enter to ring the opening bell';
  plunger = 0;
  plungerHeld = false;
  /** Per-ball tallies used for the dividend. */
  tally = { shots: 0, hits: 0, spins: 0 };
  stats: Record<string, number> = {};
  private pending = 0;
  private autoT = 0;
  private fedT = -1;
  private candleT = -1;
  private laneT = -1;
  private epsT = -1;
  private goldT = -1;
  private vaultT = -1;
  private craneT = -1; private crateT = -1; private padT = -1; private abyssT = -1; private ipoT = -1; private darkT = -1; private fomoT = -1; private crashT = -1;
  private sending = ''; private bullCool = 0; private pops = { from: '', n: 0, t: 0 }; private launched = 0;
  private wakeT = -1;
  private promoteT = -1;
  private swanT = 100;
  private msgT = 0;
  private tiltCool = 0;

  constructor(seed = Date.now()) {
    this.world = new World(seed);
    this.rng = new Rng(seed ^ 0x5bd1e995);
    this.market = new Market(new Rng(seed ^ 0x1b873593));
    this.boss = new Boss(new Rng(seed ^ 0x2545f491));
  }

  /* ---------- Player input ---------- */
  /** 0 moves every flipper on the left side, 1 every flipper on the right. */
  setFlipper(i: 0 | 1, down: boolean): void {
    const active = !this.tilted && (this.phase === 'play' || this.phase === 'ready');
    const side = i === 0 ? 1 : -1, want = down && active;
    if (want === this.world.flippers[i].pressed) return;
    for (const f of this.world.flippers) if (f.side === side) f.pressed = want;
    if (active || !down) this.cue(want ? 'flipUp' : 'flipDown', i);
    if (want) this.secrets.flip(i);
    if (want && this.phase === 'play') this.rotateLanes(i === 0 ? -1 : 1);
  }
  setPlunger(down: boolean): void {
    if (down === this.plungerHeld) return;
    if (down) {
      if (this.pending || !this.world.ballOnPlunger() || (this.phase !== 'ready' && this.phase !== 'play')) return;
      this.plungerHeld = true; this.plunger = 0; this.cue('plungerPull');
    } else {
      this.plungerHeld = false;
      this.world.launch(this.plunger);
      this.plunger = 0;
    }
  }
  nudge(dir: -1 | 0 | 1): void {
    if (this.phase !== 'play' || this.tilted) return;
    this.world.nudge(dir * 26, dir === 0 ? 34 : 14);
    this.cue('nudge', dir);
    if (this.tiltCool > 0) return;
    this.tiltCool = 0.12;
    this.tilt += 1;
    if (this.tilt > 3) {
      this.tilted = true; this.tilt = 0; this.saveLeft = 0; this.swan = null;
      for (const f of this.world.flippers) f.pressed = false;
      this.banner('Trading Halted', 'Tilt. The regulators saw that.', 'red');
      this.news('TRADING HALTED after suspicious table movement');
      this.cue('tilt');
    } else if (this.tilt >= 2) {
      this.say('Careful: the regulators are watching');
      this.cue('warn');
    }
  }

  start(): void { this.begin(0); this.news('MARKETS OPEN: fresh intern spotted near the trading floor'); }
  /** Goes straight to one boss, with three balls and nothing recorded. */
  startPractice(boss: number): void { this.begin(BOSS_STAGES[boss]); this.practice = true; }
  private begin(rank: number): void {
    const w = this.world;
    w.clearBalls();
    for (const id of ['candle', 'call', 'put', 'crate']) w.setEnabled(id, true);
    this.boss.sleep(w);
    w.kickback.L = w.kickback.R = false;
    this.score = 0; this.ball = 0; this.extraBalls = 0; this.rank = rank; this.finales = 0; this.practice = this.practiceWon = false;
    this.mission = { count: 0, mask: 0 };
    this.breakouts = 0; this.squeezeLit = false; this.mode = ''; this.swan = null; this.swanT = 100;
    this.eps.fill(false); this.lanes.fill(false); this.candles.fill(false); this.gold.fill(false); this.options.fill(false);
    this.vaultOpen = false; this.locks = 0; this.vaultPot = PAY.vaultPot; this.expiry = 0; this.combo = 0; this.comboLeft = 0;
    for (const a of [this.ipo, this.dark, this.fomo, this.crash, this.crates]) a.fill(false);
    this.ipoLit = this.crashLit = this.sinkOpen = false; this.abyssOpen = true; this.dives = this.bullHits = this.rover = 0; this.sending = '';
    this.craneT = this.crateT = this.padT = this.abyssT = this.ipoT = this.darkT = this.fomoT = this.crashT = -1; this.secrets.newGame();
    this.fedT = this.candleT = this.laneT = this.epsT = this.goldT = this.vaultT = this.wakeT = this.promoteT = -1;
    this.stats = {};
    this.market.reset();
    this.nextBall(false);
  }
  /** Leaves the current game and returns to the title screen. */
  quit(): void {
    this.world.clearBalls(); this.pending = 0; this.pops.n = 0; this.phase = 'attract'; this.plungerHeld = false; this.plunger = 0;
    this.mode = ''; this.swan = null; this.expiry = 0; this.boss.sleep(this.world); this.wakeT = this.promoteT = -1; this.practice = false;
    for (const f of this.world.flippers) f.pressed = false;
  }

  private nextBall(extra: boolean): void {
    if (!extra) this.ball++;
    this.phase = 'ready';
    this.tilted = false; this.tilt = 0; this.leverage = 0; this.bumperHits = 0; this.bumperLevel = 0;
    this.mode = ''; this.saveLeft = 0; this.swan = null; this.pending = 0; this.pops.n = 0; this.combo = 0; this.zones.clear(); this.secrets.newBall(); this.comboLeft = 0;
    for (const f of this.world.flippers) f.frozen = 0;
    if (MISSIONS[this.rank].boss !== undefined && !this.boss.active && this.promoteT <= 0) this.wakeT = 1.2;
    this.lanes.fill(false);
    this.tally = { shots: 0, hits: 0, spins: 0 };
    this.world.kickback.L = true; this.world.kickback.R = false;
    this.skillLane = this.rng.int(4); this.skillLive = true;
    this.plungerHeld = false; this.plunger = 0;
    this.world.addBallAtPlunger();
    this.say(extra ? 'Bonus season: play again' : 'Hold Space, release to launch');
    this.cue('newBall');
  }

  /* ---------- Main step: call once per physics step ---------- */
  step(): void {
    this.time += DT;
    this.world.step();
    const evs = this.world.events;
    if (evs.length) {
      for (let i = 0; i < evs.length; i++) { this.fx.push({ t: 'world', ev: evs[i] }); this.handle(evs[i]); }
      evs.length = 0;
    }
    if (this.plungerHeld) this.plunger = Math.min(1, this.plunger + DT / 1.5);
    this.timers();
    this.track(); this.secrets.step(DT);
    this.boss.step(DT, this.world, this.phase === 'play' && !this.tilted && this.world.balls.some(b => b.entered), this.onBoss);
    const changed = this.market.update(DT, this.phase === 'play' && !this.tilted);
    if (changed) this.marketChanged(changed);
  }

  /** Notices each ball arriving in a new district. */
  private track(): void {
    if (this.phase !== 'play' || this.tilted) return;
    for (const b of this.world.balls) {
      if (b.mode !== 'free' || !b.entered || b.air) continue;
      const z = b.zone;
      if (this.zones.get(b.id) === z) continue;
      this.zones.set(b.id, z); this.stats['zone' + z] = (this.stats['zone' + z] ?? 0) + 1;
      this.secrets.zone(b.id, z, b.x, b.y); this.cue('zone', z); this.progress('zone' + z);
    }
  }
  /** Pops a multiball's extra balls out of a pocket. */
  private stepPops(): void {
    const p = this.pops;
    if (p.n <= 0 || (p.t -= DT) > 0) return;
    if (this.world.balls.length < MAX_BALLS && !this.world.balls.some(b => b.mode === 'held')) { this.world.addHeld(p.from).entered = true; this.world.releaseHeld(p.from); p.n--; }
    p.t = 0.8;
  }
  /** Balls in the game that are not on the table yet. */
  get coming(): number { return this.pending + this.pops.n; }
  private timers(): void {
    if (this.msgT > 0) this.msgT -= DT;
    if (this.tiltCool > 0) this.tiltCool -= DT;
    if (this.tilt > 0) this.tilt = Math.max(0, this.tilt - DT * 0.45);
    if (this.fedT > 0 && (this.fedT -= DT) <= 0) {
      this.fedT = -1;
      if (this.sending) { this.world.sendHeld('fed', this.sending); this.sending = ''; } else this.world.releaseHeld('fed');
    }
    if (this.craneT > 0 && (this.craneT -= DT) <= 0) { this.craneT = -1; if (this.tilted) this.world.releaseHeld('crane'); else { this.world.sendHeld('crane', 'craneLift'); this.cue('crane'); } }
    if (this.padT > 0 && (this.padT -= DT) <= 0) { this.padT = -1; this.world.releaseHeld('helipad'); }
    if (this.abyssT > 0 && (this.abyssT -= DT) <= 0) { this.abyssT = -1; this.world.releaseHeld('abyss'); }
    if (this.crateT > 0 && (this.crateT -= DT) <= 0) { if (this.world.resetTargets('crate')) { this.crateT = -1; this.crates.fill(false); this.cue('targetsUp'); } else this.crateT = 0.3; }
    if (this.ipoT > 0 && (this.ipoT -= DT) <= 0) { this.ipoT = -1; this.ipo.fill(false); }
    if (this.darkT > 0 && (this.darkT -= DT) <= 0) { this.darkT = -1; this.dark.fill(false); }
    if (this.fomoT > 0 && (this.fomoT -= DT) <= 0) { this.fomoT = -1; this.fomo.fill(false); }
    if (this.crashT > 0 && (this.crashT -= DT) <= 0) { this.crashT = -1; this.crash.fill(false); }
    if (this.bullCool > 0) this.bullCool -= DT;
    this.rover = Math.floor(this.time / ROVE) % CRASH.length;
    if (this.phase === 'play') this.stepPops();
    if (this.vaultT > 0 && (this.vaultT -= DT) <= 0) { this.vaultT = -1; this.world.releaseHeld('vault'); }
    if (this.goldT > 0 && (this.goldT -= DT) <= 0) { this.goldT = -1; this.gold.fill(false); }
    if (this.comboLeft > 0 && (this.comboLeft -= DT) <= 0) this.combo = 0;
    if (this.wakeT > 0 && (this.wakeT -= DT) <= 0) { this.wakeT = -1; this.wakeBoss(); }
    if (this.expiry > 0 && this.phase === 'play' && (this.expiry -= DT) <= 0) this.endExpiry();
    if (this.promoteT > 0 && this.phase === 'play' && (this.promoteT -= DT) <= 0) { this.promoteT = -1; this.progress('bossDown'); if (this.practice) this.finishPractice(); }
    if (this.candleT > 0 && (this.candleT -= DT) <= 0) {
      if (this.world.resetTargets('candle')) { this.candleT = -1; this.candles.fill(false); this.cue('targetsUp'); }
      else this.candleT = 0.3;
    }
    if (this.laneT > 0 && (this.laneT -= DT) <= 0) { this.laneT = -1; this.lanes.fill(false); }
    if (this.epsT > 0 && (this.epsT -= DT) <= 0) { this.epsT = -1; this.eps.fill(false); }
    if (this.pending > 0) {
      const b = this.world.ballOnPlunger();
      this.autoT -= DT;
      // Multiball launches alternate between the Penthouse lanes and a long shot down the left.
      if (b) { if (this.autoT <= 0) { this.world.launch(this.launched++ % 2 ? 0.5 : AUTO_POWER); this.pending--; this.autoT = 0.9; } }
      else if (this.autoT <= 0 && !this.world.laneBusy() && this.world.balls.length < MAX_BALLS) { this.world.addBallAtPlunger(); this.autoT = 0.5; }
    }
    if (this.phase === 'play' && !this.tilted) {
      // Ball save only counts down while a ball is on the Trading Floor, where it can be lost.
      if (this.saveLeft > 0 && this.world.balls.some(b => b.mode === 'free' && b.zone === TRADING && b.entered)) this.saveLeft = Math.max(0, this.saveLeft - DT);
      if (this.swan) {
        this.swan.left -= DT;
        if (this.swan.left <= 0) { this.swan = null; this.say('The Black Swan flew away'); this.swanT = 70 + this.rng.next() * 50; }
      } else if (!this.multiball && !this.boss.active && this.wakeT <= 0 && (this.swanT -= DT) <= 0) {
        // Something within reach of the ball
        const z = this.world.balls.find(b => b.entered)?.zone ?? TRADING, near = SHOTS.filter(s => SHOT_ZONE[s] === z && s !== 'crane');
        this.swan = { shot: near[this.rng.int(near.length)], left: 18 };
        this.banner('Black Swan', `Hit the ${SHOT_NAMES[this.swan.shot].replace('The ', '')} fast`, 'red');
        this.news('BLACK SWAN EVENT: analysts insist nobody could have seen this coming');
        this.cue('swan');
      }
    }
    // The volatility disc turns whenever the market is wild, or a bear is loose.
    this.world.disc.target = this.phase !== 'play' ? 0 : this.market.state === 'bull' ? 15 : this.market.state === 'bear' || (this.boss.fighting && this.boss.def.species === 'bear' && this.boss.index > 0) ? -19 : 0;
    if (this.phase === 'bonus') {
      this.bonus.left -= DT;
      if (this.bonus.left <= 0) this.afterBonus();
    }
  }

  /* ---------- Scoring ---------- */
  get multiball(): boolean { return this.mode !== ''; }
  get multiplier(): number { return this.market.state === 'bull' ? 2 : 1; }
  /** The height of the last thing that happened, so score text floats up from the right floor. */
  private at = 0;
  pay(base: number, x: number, y: number): number { return this.phase === 'play' ? this.payAny(base, x, y) : 0; }
  payAny(base: number, x: number, y: number): number {
    if (this.tilted) return 0;
    const amt = base * this.multiplier;
    this.score += amt;
    this.fx.push({ t: 'score', amount: amt, x, y, z: this.at });
    return amt;
  }
  get swanValue(): number {
    if (!this.swan) return 0;
    return Math.round((PAY.swanMin + (PAY.swanMax - PAY.swanMin) * Math.min(1, this.swan.left / 16)) / 10_000) * 10_000;
  }

  /* ---------- Events from the table ---------- */
  private handle(e: WorldEvent): void {
    this.at = e.z;
    this.stats[e.id] = (this.stats[e.id] ?? 0) + 1;
    if (e.id === 'drain') return this.onDrain();
    if (this.phase !== 'play' && this.phase !== 'ready') return;
    if (e.id === 'plunge') { if (this.phase === 'ready') { this.cue('bell'); if (e.v < 240) this.secrets.weakPlunge(); } return; }
    if (e.id === 'entered') {
      if (this.phase === 'ready') { this.phase = 'play'; this.saveLeft = this.practice || this.boss.active ? BALL_SAVE * 1.5 : BALL_SAVE; this.say(this.missionHint()); }
      return;
    }
    if (e.id === 'rescued') { if (this.phase === 'play') this.queueLaunch(1, 0.6, true); return; }
    if (this.phase !== 'play') return;
    if (e.id === 'fed') { this.onFed(e); return; }
    if (e.id === 'vault') { this.onVault(e); return; }
    if (e.id === 'crane') { this.onCrane(e); return; }
    if (e.id === 'helipad') { this.onHelipad(e); return; }
    if (e.id === 'abyss') { this.onAbyss(e); return; }
    if (this.tilted) return;
    this.secrets.on(e);

    if (this.expiry > 0 && FRENZY.test(e.id)) this.expiryHit(e);
    if (/^boss[PDN]/.test(e.id)) return this.bossTouched(e);
    if (e.id.startsWith('shield')) { this.pay(PAY.bossHit, e.x, e.y); this.cue('shieldBreak'); return; }
    if (e.id.startsWith('bumper')) {
      this.pay(PAY.bumper[this.bumperLevel], e.x, e.y);
      this.market.hit(1); this.tally.hits++; this.skillLive = false;
      if (++this.bumperHits % 40 === 0 && this.bumperLevel < 3) {
        this.bumperLevel++;
        this.say(`Bumpers upgraded: ${shortMoney(PAY.bumper[this.bumperLevel])} each`);
        this.cue('upgrade');
      }
      return this.progress(e.id);
    }
    if (e.id.startsWith('sling')) { this.pay(PAY.sling, e.x, e.y); this.market.hit(0.3); this.tally.hits++; return; }
    if (e.id.startsWith('candle')) return this.onCandle(+e.id.slice(6), e);
    if (/^gold\d/.test(e.id)) return this.onGold(+e.id.slice(4), e);
    if (/^(call|put)\d/.test(e.id)) return this.onOption(+e.id.slice(-1) + (e.id[0] === 'p' ? 2 : 0), e);
    if (/^eps\d/.test(e.id)) return this.onEps(+e.id.slice(3), e);
    if (/^lane\d/.test(e.id)) return this.onLane(+e.id.slice(4), e);
    if (/^ipo\d/.test(e.id)) return this.onIpo(+e.id.slice(3), e);
    if (/^dark\d/.test(e.id)) return this.onDark(+e.id.slice(4), e);
    if (/^fomo\d/.test(e.id)) return this.onFomo(+e.id.slice(4), e);
    if (/^crate\d/.test(e.id)) return this.onCrate(+e.id.slice(5), e);
    if (/^crash\d/.test(e.id)) return this.onCrash(+e.id.slice(5), e);
    if (/^slot\d$/.test(e.id)) return this.onSlot(+e.id.slice(4), e);
    switch (e.id) {
      case 'spin': this.pay(PAY.spin, e.x, e.y); this.market.hit(0.5); this.tally.spins++; return this.progress('spin');
      case 'inlaneL': case 'inlaneR': this.pay(PAY.inlane, e.x, e.y); return;
      case 'outlaneL': case 'outlaneR':
        this.pay(PAY.outlane, e.x, e.y); this.market.hit(-12);
        this.say(e.id === 'outlaneL' ? 'Margin call' : 'Liquidated');
        return;
      case 'bailoutL': case 'bailoutR':
        this.banner('Bailout', 'Too big to drain', 'gold'); this.news('GOVERNMENT BAILS OUT pinball, citing systemic risk');
        this.cue('bailout'); return;
      case 'rampL': case 'rampR':
        this.pay(PAY.ramp, e.x, e.y); this.market.hit(e.id === 'rampL' ? 13 : 9); return this.onShot(e.id, e);
      case 'orbitL': case 'orbitR':
        this.pay(PAY.orbit, e.x, e.y); this.market.hit(8); return this.onShot(e.id, e);
      case 'elevator': case 'corkscrew': case 'moonshot': case 'skybridge': case 'coaster': case 'hatch':
        this.pay(PAY[e.id], e.x, e.y); this.market.hit(10); return this.onShot(e.id, e);
      case 'subN': case 'subS':
        this.pay(PAY.subway, e.x, e.y); this.market.hit(8); return this.onShot('subway', e);
      case 'bull': return this.onBull(e);
      case 'door': this.pay(PAY.door, e.x, e.y); this.cue('door'); return;
      case 'sonar': this.pay(PAY.sonar, e.x, e.y); this.cue('sonar'); return;
      case 'alleyEnter': this.cue('tunnel'); return;
      case 'disc': this.pay(PAY.disc, e.x, e.y); return;
    }
  }

  private onShot(shot: Shot, e: WorldEvent): void {
    const rankBefore = this.rank;
    this.tally.shots++;
    this.skillLive = false;
    this.cue('shot');
    this.onCombo(e);
    this.bossShot(shot, e);
    if (this.swan?.shot === shot) {
      const v = this.pay(this.swanValue, e.x, e.y);
      this.secrets.swanShot(this.swan.left, e);
      this.swan = null; this.swanT = 90 + this.rng.next() * 60;
      this.banner('Black Swan Hedged', money(v), 'gold'); this.cue('jackpot');
    }
    if (shot === 'rampR' && this.market.state === 'bear') {
      const v = this.pay(PAY.buyTheDip, e.x, e.y);
      this.market.enter('normal', 0); this.market.hit(45);
      this.banner('Bought the Dip', money(v), 'green'); this.news('RETAIL TRADER BUYS THE DIP, dip is over'); this.cue('jackpot');
    }
    if (this.multiball) this.multiballShot(shot, e);
    if (this.rank === LAST) this.pay(PAY.finaleShot, e.x, e.y);
    // A jackpot may just have finished a mission; the same shot must not also count toward the next one.
    if (this.rank === rankBefore) this.progress(shot);
  }

  private multiballShot(shot: Shot, e: WorldEvent): void {
    if (!this.mode || !this.jackpots[shot]) return;
    this.jackpots[shot] = false;
    MODES[this.mode].hit(this, shot, e);
    this.progress('jackpot');
  }
  /** Starts a multiball. The pocket the ball is in, if any, holds it until the show is over. */
  private startMode(id: ModeId): void {
    const m = MODES[id];
    this.mode = id; this.swan = null; this.jackpots = m.lit(); this.crashPay = PAY.jackpot - PAY.crashStep; this.vaultPot = PAY.vaultPot;
    this.saveLeft = Math.max(this.saveLeft, m.save);
    if (m.from) this.pops = { from: m.from, n: m.balls, t: 3 }; else this.queueLaunch(m.balls, 1.2);
    this.stats['mode:' + id] = (this.stats['mode:' + id] ?? 0) + 1;
    this.banner(m.title, m.sub, 'gold'); this.news(m.news); this.cue('multiball');
  }
  /** Chained shots pay more each time. */
  private onCombo(e: WorldEvent): void {
    this.combo = this.comboLeft > 0 ? this.combo + 1 : 1; this.comboLeft = COMBO_TIME;
    if (this.combo < 2) return;
    const v = this.pay(PAY.combo * Math.min(10, this.combo - 1), e.x, e.y + 4);
    if (this.combo > 2) this.banner(`Arbitrage ${this.combo}x`, `${money(v)} combo`, 'green'); else this.say(`Arbitrage combo: ${shortMoney(v)}`);
    this.cue('combo', this.combo);
  }

  private onCandle(i: number, e: WorldEvent): void {
    this.candles[i] = true;
    this.pay(PAY.candle, e.x, e.y);
    this.market.hit(4); this.tally.hits++;
    const up = this.candles.filter(Boolean).length;
    this.cue('candle', up);
    this.progress('candle');
    if (up < 5) return;
    const v = this.pay(PAY.breakout, e.x, e.y);
    this.breakouts++;
    this.market.hit(16);
    this.candleT = 1.4;
    this.banner('Breakout', `All green: ${money(v)}`, 'green');
    this.cue('breakout');
    if (!this.multiball && !this.squeezeLit) {
      this.squeezeLit = true;
      this.say('Short Squeeze is lit at the Fed');
      this.news('SHORT INTEREST AT RECORD HIGH, what could go wrong');
    }
    this.progress('breakout');
  }
  private onEps(i: number, e: WorldEvent): void {
    this.pay(PAY.eps, e.x, e.y); this.market.hit(2); this.tally.hits++;
    if (this.eps[i] || this.epsT > 0) { this.cue('target'); return; }
    this.eps[i] = true; this.cue('target', 1);
    if (!this.eps.every(Boolean)) return;
    this.epsT = 1.2;
    this.pay(PAY.epsBank, e.x, e.y);
    this.world.kickback.L = this.world.kickback.R = true; this.sinkOpen = true;
    this.banner('Earnings Beat', 'Bailouts lit, and the Fed has a trapdoor', 'green');
    this.news('EARNINGS BEAT ESTIMATES after estimates were quietly lowered');
    this.cue('award');
    this.progress('epsBank');
  }
  private onGold(i: number, e: WorldEvent): void {
    this.pay(PAY.gold, e.x, e.y); this.market.hit(3); this.tally.hits++;
    if (this.mode === 'bankRun') { this.vaultPot += PAY.vaultPotStep; if (--this.refill <= 0) this.jackpots.vault = true; this.say(`Vault now holds ${shortMoney(this.vaultPot)}`); this.cue('target', 1); return; }
    if (this.gold[i] || this.goldT > 0) { this.cue('target'); return; }
    this.gold[i] = true; this.cue('target', 1);
    if (!this.gold.every(Boolean)) return;
    this.goldT = 1.2;
    this.pay(PAY.goldBank, e.x, e.y);
    if (!this.vaultOpen) { this.vaultOpen = true; this.news('GOLD RUSH: vault door left open, security at lunch'); }
    this.banner('Gold Standard', 'The Vault is open', 'gold');
    this.cue('award');
    this.progress('goldBank');
  }
  private onVault(e: WorldEvent): void {
    this.vaultT = this.tilted ? 0.5 : 1.3;
    if (this.tilted) return;
    this.cue('vault');
    const start = this.vaultOpen && !this.multiball && this.locks === LOCKS - 1;
    if (this.vaultOpen && !this.multiball) {
      this.locks++; this.vaultOpen = false; this.pay(PAY.lock, e.x, e.y);
      if (!start) this.banner('Deposit Locked', `${this.locks} of ${LOCKS} for a Bank Run`, 'gold');
    } else if (!this.multiball) { this.pay(PAY.vaultShut, e.x, e.y); this.say('Vault shut. Light G-O-L-D to open it.'); }
    this.onShot('vault', e);
    if (start) { this.locks = 0; this.vaultOpen = false; this.vaultT = 2.2; this.startMode('bankRun'); }
  }
  /* ---------- Midtown ---------- */
  private onBull(e: WorldEvent): void {
    this.tally.hits++; this.market.hit(2); this.pay(PAY.bull, e.x, e.y);
    if (this.bullCool > 0) return;
    this.bullCool = 0.25;
    if (this.crashLit && !this.multiball) { this.crashLit = false; this.onShot('bull', e); this.startMode('flashCrash'); return; }
    if (++this.bullHits < CHARGE) { this.cue('bullHit', this.bullHits); return; }
    this.bullHits = 0; const v = this.pay(PAY.bullCharge, e.x, e.y); this.market.hit(18);
    this.banner('The Bull Charges', money(v), 'gold'); this.cue('bullCharge');
    this.secrets.bullCharged(e); this.onShot('bull', e);
  }
  private onCrate(i: number, e: WorldEvent): void {
    this.crates[i] = true; this.pay(PAY.crate, e.x, e.y); this.market.hit(3); this.tally.hits++; this.cue('candle', 1 + this.crates.filter(Boolean).length);
    // Two are enough: the last one is lifted out of the way.
    if (this.crates.filter(Boolean).length < 2) return;
    this.crates.fill(true); this.world.setEnabled('crate', false); this.say('The Crane is clear: shoot it');
  }
  private onCrane(e: WorldEvent): void {
    this.craneT = 1; this.crateT = 5;
    if (this.tilted) return;
    this.pay(PAY.crane, e.x, e.y); this.say('Going up'); this.onShot('crane', e);
  }
  private onFomo(i: number, e: WorldEvent): void {
    this.pay(PAY.fomo, e.x, e.y); this.market.hit(2); this.tally.hits++;
    if (this.fomo[i] || this.fomoT > 0) { this.cue('target'); return; }
    this.fomo[i] = true; this.cue('target', 1);
    if (!this.fomo.every(Boolean)) return;
    this.fomoT = 1.2; const v = this.pay(PAY.fomoBank, e.x, e.y);
    if (this.bumperLevel < 3) this.bumperLevel++;
    this.saveLeft = Math.max(this.saveLeft, 10);
    this.banner('F-O-M-O', `${money(v)}. Bumpers up, ball save on.`, 'green'); this.news('EVERYONE YOU KNOW already bought in, reports everyone you know'); this.cue('award');
    this.progress('fomoBank');
  }
  /** Bond Alley: one letter is lit at a time. */
  private onCrash(i: number, e: WorldEvent): void {
    if (i !== this.rover || this.crash[i] || this.crashT > 0) { this.pay(PAY.crash, e.x, e.y); this.cue('step', i); return; }
    this.crash[i] = true; this.pay(PAY.crashLetter, e.x, e.y); this.cue('target', 1);
    const left = this.crash.filter(c => !c).length;
    if (left) { this.say(`C-R-A-S-H: ${left} to go`); return; }
    this.crashT = 1.4; this.crashLit = true; this.banner('Circuits Primed', 'Hit the Golden Bull for a Flash Crash', 'red'); this.cue('award');
  }
  /** The three slots at the foot of the Ticker Drop. */
  private onSlot(i: number, e: WorldEvent): void {
    const v = this.pay(PAY.slot[i], SLOT_X[i], 62);
    if (i === 0) { this.world.kickback.L = this.world.kickback.R = true; this.say(`Dividend: ${shortMoney(v)}, bailouts lit`); }
    else if (i === 1) this.say('Down the drain, into the Dark Pool');
    else { this.market.hit(22); this.say(`Market order filled: ${shortMoney(v)}`); }
    this.cue('slot', i); void e;
  }

  /* ---------- The Rooftop ---------- */
  private onIpo(i: number, e: WorldEvent): void {
    this.pay(PAY.ipo, e.x, e.y); this.market.hit(3); this.tally.hits++;
    if (this.ipo[i] || this.ipoT > 0) { this.cue('target'); return; }
    this.ipo[i] = true; this.cue('target', 1);
    if (!this.ipo.every(Boolean)) return;
    this.ipoT = 1.2; this.pay(PAY.ipoBank, e.x, e.y);
    if (!this.multiball) this.ipoLit = true;
    this.banner('Ready to List', 'The Helipad is lit for IPO Day', 'gold'); this.cue('award'); this.progress('ipoBank');
  }
  private onHelipad(e: WorldEvent): void {
    this.padT = this.tilted ? 0.5 : 1.3;
    if (this.tilted) return;
    this.cue('heli'); this.pay(PAY.helipad, e.x, e.y);
    // Landing here always counts for something: it fills in a letter.
    if (!this.ipoLit && !this.multiball) { const i = this.ipo.indexOf(false); if (i >= 0) this.onIpo(i, e); }
    const start = this.ipoLit && !this.multiball;
    this.onShot('helipad', e);
    if (start) { this.ipoLit = false; this.padT = 2.2; this.startMode('ipoDay'); } else if (!this.multiball) this.say(this.ipoLit ? 'IPO Day' : 'Helipad. Light I-P-O for IPO Day.');
  }

  /* ---------- The Dark Pool ---------- */
  private onDark(i: number, e: WorldEvent): void {
    this.pay(PAY.dark, e.x, e.y); this.market.hit(2); this.tally.hits++; this.progress('dark');
    if (this.dark[i] || this.darkT > 0) { this.cue('target'); return; }
    this.dark[i] = true; this.cue('target', 1);
    if (!this.dark.every(Boolean)) return;
    this.darkT = 1.2; this.pay(PAY.darkBank, e.x, e.y); this.abyssOpen = true;
    this.banner('Lights Out', 'The Abyss is open', 'gold'); this.cue('award'); this.progress('darkBank');
  }
  private onAbyss(e: WorldEvent): void {
    this.abyssT = this.tilted ? 0.5 : 1.3;
    if (this.tilted) return;
    this.cue('abyss'); this.pay(PAY.abyss, e.x, e.y);
    if (!this.abyssOpen && !this.multiball) { const i = this.dark.indexOf(false); if (i >= 0) this.onDark(i, e); }
    const dive = this.abyssOpen && !this.multiball;
    if (dive) { this.dives++; this.abyssOpen = false; }
    const start = dive && this.dives >= DIVES;
    this.onShot('abyss', e);
    if (start) { this.dives = 0; this.abyssT = 2.2; this.startMode('liquidity'); }
    else if (dive) this.banner('Off the Record', `Dive ${this.dives} of ${DIVES} for a Liquidity Event`, 'gold');
    else if (!this.multiball) this.say('The Abyss. Light D-A-R-K to open it.');
  }

  private onOption(i: number, e: WorldEvent): void {
    this.options[i] = true;
    this.pay(PAY.option, e.x, e.y); this.market.hit(i < 2 ? 5 : -3); this.tally.hits++;
    this.cue('candle', 1 + this.options.filter(Boolean).length);
    if (!this.options.every(Boolean)) return;
    const v = this.pay(PAY.optionsBank, e.x, e.y);
    this.expiry = EXPIRY_TIME; this.expiryPay = PAY.expiry;
    this.banner('Options Expiry', `${money(v)}. Every hit pays extra for ${EXPIRY_TIME} seconds`, 'gold');
    this.news('OPTIONS EXPIRY: traders discover what theta was');
    this.cue('breakout');
  }
  private expiryHit(e: WorldEvent): void {
    this.pay(this.expiryPay, e.x, e.y + 2);
    this.expiryPay = Math.min(PAY.expiryMax, this.expiryPay + PAY.expiryStep);
  }
  private endExpiry(): void {
    this.expiry = 0;
    if (this.world.resetTargets('call') && this.world.resetTargets('put')) { this.options.fill(false); this.cue('targetsUp'); }
    else this.expiry = 0.3;
  }

  /* ---------- Boss fights ---------- */
  private wakeBoss(): void {
    const i = MISSIONS[this.rank].boss;
    if (i === undefined || this.boss.active) return;
    this.boss.wake(i); this.swan = null;
    this.banner(this.boss.def.name, this.boss.def.intro, 'red'); this.news(this.boss.def.news);
    if (this.phase === 'play') this.saveLeft = Math.max(this.saveLeft, 15);
    if (this.boss.def.species === 'whale') this.sinkOpen = true;
    this.cue('bossWake', i);
  }
  private bossTouched(e: WorldEvent): void {
    const crit = this.boss.vulnerable, n = this.boss.touch(this.world, this.onBoss);
    if (n) this.bossDamaged(n, crit, e.x, e.y);
  }
  /** Every main shot hurts him too, so the fight never stalls while the ball is downstairs. */
  private bossShot(shot: Shot, e: WorldEvent): void {
    if (!this.boss.fighting) return;
    if (shot === 'fed') { this.boss.stun = 5; this.say('The Fed intervenes: stunned, double damage'); this.cue('stun'); }
    const crit = this.boss.vulnerable, n = this.boss.hurt(BOSS_DAMAGE[shot] ?? 2, this.world, this.onBoss);
    if (n) this.bossDamaged(n, crit, e.x, e.y);
  }
  private bossDamaged(n: number, crit: boolean, x: number, y: number): void {
    this.pay(crit ? PAY.bossCrit : PAY.bossHit, x, y);
    this.fx.push({ t: 'damage', n, crit, x: this.boss.x, y: this.boss.y, z: FLOOR_Z[this.boss.lair.floor] });
    this.cue(crit ? 'bossCrit' : 'bossHit');
    this.market.hit(3);
    if (this.boss.pot > 0) {
      const back = this.boss.pot * 2; this.boss.pot = this.boss.potLeft = 0; this.score += back;
      this.banner('Short Covered', `You take back ${money(back)}`, 'green'); this.cue('jackpot');
    }
  }
  private onBoss: BossEmit = (name, x, y) => {
    const b = this.boss;
    this.stats['boss:' + name] = (this.stats['boss:' + name] ?? 0) + 1;
    this.fx.push({ t: 'boss', name, x, y, z: FLOOR_Z[b.lair.floor] });
    if (name === 'ready') this.say(b.def.taunt);
    else if (name === 'wind') this.say({ paper: 'Margin call incoming: flip to bat it back', shields: 'He is building a PUT wall', stomp: 'Brace: a big one is coming', short: 'You are being shorted', dive: 'He is diving', gust: 'Here comes the wind' }[b.wind!.a]);
    else if (name === 'parry') { this.pay(PAY.bossParry, x, y); this.say('Margin call denied'); }
    else if (name === 'paperHit') { const crit = b.vulnerable, n = b.hurt(2, this.world, this.onBoss); if (n) this.bossDamaged(n, crit, x, y); }
    else if (name === 'shredded') this.pay(PAY.paper, x, y);
    else if (name === 'frozen') this.say('Margin call: flipper frozen');
    else if (name === 'short') {
      b.pot = Math.min(4_000_000, Math.floor(this.score * 0.04)); b.potLeft = 10; this.score -= b.pot;
      if (b.pot > 0) this.banner('Shorted', `${money(b.pot)} taken. Hit back for double.`, 'red');
    } else if (name === 'surface') this.say('He is up for air: double damage');
    else if (name === 'shortLost') this.say('Your money is gone');
    else if (name === 'phase') { this.banner(b.phase === 1 ? 'Wounded' : 'Furious', 'and faster', 'red'); }
    else if (name === 'dying') { this.banner({ bear: 'Bear Defeated', whale: 'Whale Beached', swan: 'Swan Hedged' }[b.def.species], b.def.name, 'green'); this.saveLeft = Math.max(this.saveLeft, 12); this.promoteT = 2.8; }
  };
  private finishPractice(): void {
    this.practiceWon = true; this.world.clearBalls(); this.pending = 0; this.pops.n = 0; this.phase = 'over'; this.mode = '';
    for (const f of this.world.flippers) f.pressed = false;
    this.cue('gameOver');
  }

  private onLane(i: number, e: WorldEvent): void {
    if (this.skillLive && i === this.skillLane) {
      const v = this.pay(PAY.skillShot * this.ball, e.x, e.y);
      this.banner('Opening Bell', `Skill shot: ${money(v)}`, 'gold'); this.cue('award');
      this.market.hit(12);
    }
    this.skillLive = false;
    this.pay(PAY.topLane, e.x, e.y); this.market.hit(2);
    this.cue('lane');
    if (this.laneT > 0) return;
    this.lanes[i] = true;
    if (!this.lanes.every(Boolean)) return;
    this.laneT = 1;
    this.pay(PAY.topLanes, e.x, e.y);
    this.raiseLeverage();
  }
  private raiseLeverage(): void {
    if (this.leverage < LEVERAGE.length - 1) {
      this.leverage++;
      this.banner('B-U-L-L', `Leverage is now ${LEVERAGE[this.leverage]}x`, 'gold');
    } else { this.pay(500_000, CX, 232); this.banner('Oversubscribed', 'Max leverage: $500,000', 'gold'); }
    this.cue('award');
  }
  private rotateLanes(d: number): void {
    if (this.laneT > 0) return;
    const [a, b, c, e] = this.lanes;
    this.lanes = d > 0 ? [e, a, b, c] : [b, c, e, a];
  }

  private onFed(e: WorldEvent): void {
    // Tilt or not, the ball must always come back out.
    this.fedT = this.tilted ? 0.5 : 1.9;
    if (this.tilted) return;
    this.cue('fed');
    const ready = this.squeezeLit || this.rank === SQUEEZE_STAGE, squeeze = !this.multiball && ready;
    // The trapdoor: open once E-P-S is lit, during Off the Books, while the Whale is up, and in a Liquidity Event
    const down = !squeeze && !(this.multiball && this.jackpots.fed) && (this.sinkOpen || (this.boss.active && this.boss.def.species === 'whale') || (this.rank === SINK_STAGE && this.mission.count === 0)) || this.mode === 'liquidity';
    const special = this.boss.active || (this.multiball ? this.jackpots.fed : ready || this.swan?.shot === 'fed');
    this.onShot('fed', e);
    if (squeeze) { this.squeezeLit = false; this.startMode('squeeze'); return; }
    if (down) { this.sinkOpen = false; this.sending = 'sink'; this.fedT = 1.1; this.say('The floor gives way'); this.cue('trapdoor'); return; }
    if (!special) { this.fedDecision(e); this.sinkOpen = true; }
  }
  private fedDecision(e: WorldEvent): void {
    const r = this.rng.next();
    if (r < 0.24) { const v = this.pay(500_000, e.x, e.y); this.market.hit(25); this.banner('Rate Cut', money(v), 'green'); this.news('FED CUTS RATES, markets forget everything else'); }
    else if (r < 0.42) { const v = this.pay(250_000, e.x, e.y); this.market.hit(-20); this.banner('Rate Hike', `${money(v)}, but the market hates it`, 'red'); this.news('FED HIKES RATES, sad trombone heard on trading floor'); }
    else if (r < 0.56) { this.saveLeft = Math.max(this.saveLeft, 20); this.banner('Circuit Breaker', 'Ball save for 20 seconds', 'gold'); }
    else if (r < 0.7) this.raiseLeverage();
    else if (r < 0.82) { this.pay(1_200, e.x, e.y); this.banner('Stimulus Check', '$1,200. Do not spend it all at once.', 'gold'); this.news('STIMULUS CHECK ARRIVES, immediately becomes options'); }
    else if (r < 0.95 || this.extraBalls > 0) { const v = this.pay(1_000_000, e.x, e.y); this.market.hit(30); this.banner('Quantitative Easing', `Money printer: ${money(v)}`, 'green'); this.news('MONEY PRINTER CONFIRMED to go brrr'); }
    else this.awardExtraBall();
    this.cue('award');
  }
  private awardExtraBall(): void {
    this.extraBalls++;
    this.banner('Bonus Season', 'Extra ball', 'gold'); this.cue('extraBall');
  }

  private queueLaunch(n: number, delay: number, ballWaiting = false): void {
    this.pending += n;
    this.autoT = ballWaiting ? delay : Math.max(this.autoT, delay);
  }

  /* ---------- Missions and career ---------- */
  missionHint(): string {
    const m = MISSIONS[this.rank];
    return m.hint ? m.hint(this.mission) : m.goal;
  }
  private progress(ev: string): void {
    const m = MISSIONS[this.rank];
    if (this.tilted || !m.on(ev, this.mission)) return;
    if (this.mission.count < m.total) {
      if (!ev.startsWith('bumper') && ev !== 'spin') this.say(`${m.name}: ${this.mission.count} of ${m.total}`);
      return;
    }
    this.at = 0; const v = this.pay(m.reward, CX, 45);
    this.mission = { count: 0, mask: 0 };
    const beat = m.boss;
    if (this.rank < LAST) {
      this.rank++;
      this.banner(`Promoted: ${RANKS[this.rank]}`, `${m.name} complete: ${money(v)}`, 'gold');
      this.news(`PROMOTION: local pinball now ${RANKS[this.rank]}, corner office pending`);
      if (beat !== undefined && beat < BOSSES.length - 1) { this.extraBalls++; this.news('BONUS SEASON: extra ball approved by accounting'); }
      if (beat === BOSSES.length - 1) { this.finales++; this.banner('You Beat the Market', 'Wall Street is yours', 'gold'); this.news('BEAR MARKETS CANCELLED: local legend retires the Great Bear'); this.cue('victory'); return; }
      if (MISSIONS[this.rank].boss !== undefined) { this.wakeT = 2.6; this.news(`SEISMOGRAPHS TWITCH near the ${ZONE_NAMES[LAIRS[BOSSES[MISSIONS[this.rank].boss!].species].zone]}`); }
    } else {
      this.finales++;
      this.banner('Too Big to Fail', money(v), 'gold');
      this.news('PINBALL DECLARED SYSTEMICALLY IMPORTANT');
    }
    this.cue('promotion');
  }
  /** Shots that should be lit right now, for the table lights. */
  isLit(shot: Lamp): boolean {
    return MISSIONS[this.rank].lit(this.mission).includes(shot);
  }

  private marketChanged(s: string): void {
    if (s === 'bull') { this.banner('Bull Market', 'All scoring doubled for 30 seconds', 'green'); this.news('BULL MARKET: everyone is a genius again'); this.cue('bull'); }
    else if (s === 'bear') { this.banner('Bear Market', `Buy the dip: Bear Ramp pays ${shortMoney(PAY.buyTheDip)}`, 'red'); this.news('BEAR MARKET: portfolio now a long-term investment'); this.cue('bear'); }
    else this.cue('marketNormal');
  }

  /* ---------- Losing the ball ---------- */
  private onDrain(): void {
    if (this.phase !== 'play' && this.phase !== 'ready') return;
    const left = this.world.balls.length + this.coming;
    if (this.saveLeft > 0 && !this.tilted) {
      this.queueLaunch(1, 0.5);
      if (!this.multiball && !this.boss.active) { this.saveLeft = Math.min(this.saveLeft, 3); this.banner('Circuit Breaker', 'Ball saved', 'gold'); }
      this.cue('saved');
      return;
    }
    if (left > 0) {
      if (left === 1 && this.mode) { this.say(MODES[this.mode].over); this.mode = ''; this.cue('multiballEnd'); }
      return;
    }
    this.mode = ''; this.swan = null; this.sending = ''; this.boss.rest(this.world);
    if (this.expiry > 0) this.endExpiry();
    this.market.hit(-38);
    if (this.market.state !== 'normal') this.market.enter('normal', 0);
    const base = this.tally.shots * 10_000 + this.tally.hits * 1_000 + this.tally.spins * 500 + this.rank * 25_000;
    const mult = LEVERAGE[this.leverage];
    this.bonus = { count: base, mult, total: this.tilted ? 0 : base * mult, left: this.tilted ? 1.6 : 3.4 };
    this.score += this.bonus.total;
    this.phase = 'bonus';
    for (const f of this.world.flippers) f.pressed = false;
    this.cue('drain');
    if (!this.tilted) this.banner('Dividend', `${money(base)} x ${mult} = ${money(this.bonus.total)}`, 'gold');
    this.news(DRAIN_NEWS[this.rng.int(DRAIN_NEWS.length)]);
  }
  private afterBonus(): void {
    if (this.extraBalls > 0) { this.extraBalls--; this.nextBall(true); }
    else if (this.ball < 3) this.nextBall(false);
    else {
      this.phase = 'over';
      this.say('Market closed');
      this.cue('gameOver');
    }
  }

  /* ---------- Output helpers ---------- */
  cue(name: string, n?: number): void { this.fx.push({ t: 'cue', name, n }); }
  banner(title: string, sub: string, tone: 'green' | 'red' | 'gold'): void {
    this.fx.push({ t: 'banner', title, sub, tone }); this.say(title);
  }
  news(text: string): void { this.fx.push({ t: 'news', text }); }
  say(m: string): void { this.message = m; this.msgT = 3.5; }
  /** The line shown on the message board. */
  get board(): string {
    if (this.msgT > 0 || this.phase !== 'play') return this.message;
    if (this.tilted) return 'Trading halted';
    if (this.boss.fighting) {
      const b = this.boss;
      if (b.potLeft > 0) return `Hit back for ${shortMoney(b.pot * 2)}`;
      if (b.under > 0) return 'He is under water: wait';
      if (b.vulnerable) return 'Wide open: double damage';
      return `${b.def.name}: ${ZONE_NAMES[b.lair.zone]}`;
    }
    if (this.expiry > 0) return `Options Expiry: +${shortMoney(this.expiryPay)} a hit`;
    if (this.swan) return `Black Swan: ${SHOT_NAMES[this.swan.shot]} ${shortMoney(this.swanValue)}`;
    if (this.mode) return MODES[this.mode].board(this);
    if (this.market.state === 'bear') return 'Buy the dip: Bear Ramp';
    if (this.squeezeLit) return 'Shoot the Fed for multiball';
    if (this.crashLit) return 'Hit the Golden Bull: Flash Crash';
    if (this.ipoLit) return 'Rooftop: Helipad for IPO Day';
    return this.missionHint();
  }
}

/** The most balls the table will hold. */
export const MAX_BALLS = 8;
/** What each shot does to a boss. Shots not listed do 2. */
const BOSS_DAMAGE: Partial<Record<Shot, number>> = { orbitL: 1, orbitR: 1, fed: 1, subway: 1, elevator: 1, vault: 3, helipad: 3, abyss: 3, hatch: 3, coaster: 3, bull: 3 };
/** Everything that pays extra during Options Expiry. */
const FRENZY = /^(bumper|sling|candle|eps|gold|lane|boss|shield|ipo|dark|fomo|bull$|ramp[LR]$|orbitL|orbitR$|elevator$|corkscrew$|moonshot$|coaster$|hatch$|sub[NS]$)/;

const DRAIN_NEWS = [
  'FLASH CRASH: ball seen leaving through the bottom of the chart',
  'ANALYST DOWNGRADES FLIPPERS from Buy to Nap',
  'CORRECTION WAS HEALTHY, says person who lost everything',
  'INVESTORS REMINDED that balls can go down as well as up',
  'LIQUIDITY DRAINS from market, also from table',
];
