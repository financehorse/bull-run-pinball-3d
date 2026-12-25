/**
 * The twelve secrets. SPOILERS: this file explains them all. The game only ever shows the clue,
 * and the name once found.
 */
import type { WorldEvent } from '../physics/world';
import { CX, idNumber } from '../table/layout';
import type { Game } from './game';
import { money, PAY } from './scoring';

export interface SecretDef { id: string; name: string; clue: string; line: string }
export const SECRETS: SecretDef[] = [
  { id: 'code', name: 'Insider Trading', clue: 'Before the bell, some traders tap out a message.', line: 'You knew before the bell' },
  { id: 'service', name: 'Service Entrance', clue: 'Deliveries go round the back of the Vault.', line: 'Nobody checks the back door' },
  { id: 'hold', name: 'Buy and Hold', clue: 'The oldest advice is to do nothing, with both hands.', line: 'Patience pays' },
  { id: 'soft', name: 'Dead Cat Bounce', clue: 'Three timid openings in a row.', line: 'It came back down. Three times.' },
  { id: 'slots', name: 'Straight Flush', clue: 'The pins on the left have an order they like.', line: 'Left, middle, right' },
  { id: 'door', name: 'Golden Parachute', clue: 'Some executives never stop going round.', line: 'Out one side, in the other' },
  { id: 'spin', name: 'High Frequency', clue: 'Trade the volume faster than anyone can count.', line: 'All in one go' },
  { id: 'tour', name: 'Diversified', clue: 'One ball, every address in the city, no dawdling.', line: 'Never all in one basket' },
  { id: 'matador', name: 'Matador', clue: 'Wave the red flag twice before he calms down.', line: 'Two charges, no gorings' },
  { id: 'nerve', name: 'Nerves of Steel', clue: 'A black swan is worth more to those who wait.', line: 'Hedged at the last second' },
  { id: 'order', name: 'The Oldest Trick', clue: 'Three bumpers. Do as they say, in the right order.', line: 'Buy. HODL. Sell.' },
  { id: 'shell', name: 'Shell Company', clue: 'Deep down, one wall sounds hollow.', line: 'Registered at a wall in the Dark Pool' },
];
/** 0 is a left flip, 1 a right flip. */
export const CODE = [0, 0, 1, 1, 0, 1, 0, 1];
const HOLD = 9;
/** Seconds one ball has to see all five districts. */
const TOUR = 45;

/** Watches the game for each secret. The set of finds belongs to the player's save. */
export class Secrets {
  found = new Set<string>();
  private taps: number[] = []; private held = 0; private soft = 0; private slot = 0; private doors = 0; private burst = 0; private burstT = 0;
  /** When each ball was last in each district. */
  private seen = new Map<number, number[]>(); private charged = -99; private trick = 0; private knocked = -99; knocks = 0;
  constructor(private g: Game) {}
  get all(): boolean { return SECRETS.every(s => this.found.has(s.id)); }

  newGame(): void { this.slot = 0; this.knocks = 0; this.charged = this.knocked = -99; this.newBall(); }
  newBall(): void { this.taps = []; this.held = 0; this.soft = 0; this.doors = 0; this.burst = 0; this.trick = 0; this.seen.clear(); }

  find(id: string, x = CX, y = 60): void {
    const g = this.g, s = SECRETS.find(q => q.id === id)!;
    if (g.tilted || (g.phase !== 'play' && g.phase !== 'ready')) return;
    const fresh = !this.found.has(id) && !g.practice;
    if (!fresh) { g.payAny(PAY.secret / 4, x, y); g.say(s.name); g.cue('award'); return; }
    this.found.add(id);
    const v = g.payAny(PAY.secret, x, y);
    g.fx.push({ t: 'secret', id });
    g.banner(`Secret: ${s.name}`, `${s.line}. ${money(v)}`, 'gold'); g.cue('secret');
    if (this.all) { g.payAny(PAY.allSecrets, x, y); g.news('THE INVISIBLE HAND steps out from behind the curtain, asks for a selfie'); g.banner('The Invisible Hand', `Every secret found: ${money(PAY.allSecrets)}`, 'gold'); }
  }
  flip(side: 0 | 1): void {
    if (this.g.phase !== 'ready') return;
    this.taps.push(side); if (this.taps.length > CODE.length) this.taps.shift();
    if (this.taps.length === CODE.length && this.taps.every((t, i) => t === CODE[i])) { this.taps = []; this.find('code'); }
  }
  step(dt: number): void {
    const g = this.g, f = g.world.flippers;
    if (g.phase === 'play' && f[0].pressed && f[1].pressed) { const was = this.held; this.held += dt; if (was < HOLD && this.held >= HOLD) this.find('hold'); }
    else this.held = 0;
    if (this.burstT > 0 && (this.burstT -= dt) <= 0) this.burst = 0;
  }
  /** One ball moved into a district. */
  zone(ball: number, zone: number, x: number, y: number): void {
    const at = this.seen.get(ball) ?? [-999, -999, -999, -999, -999]; at[zone] = this.g.time; this.seen.set(ball, at);
    if (this.g.time - Math.min(...at) < TOUR) { this.seen.delete(ball); this.find('tour', x, y); }
  }
  weakPlunge(): void { if (++this.soft === 3) this.find('soft'); }
  bullCharged(e: WorldEvent): void { if (this.g.time - this.charged < 12) { this.charged = -99; this.find('matador', e.x, e.y); } else this.charged = this.g.time; }
  swanShot(left: number, e: WorldEvent): void { if (left <= 3) this.find('nerve', e.x, e.y); }

  on(e: WorldEvent): void {
    if (e.id === 'service') this.find('service', e.x, e.y);
    else if (e.id === 'door') { if (++this.doors === 45) this.find('door', e.x, e.y); }
    else if (e.id === 'spin') { this.burstT = 0.5; if (++this.burst === 24) this.find('spin', e.x, e.y); }
    else if (e.id === 'flipperHit') this.trick = 0;
    else if (e.id.startsWith('bumper')) {
      const n = idNumber(e.id); if (n > 2) { this.trick = 0; return; }
      this.trick = n === this.trick ? this.trick + 1 : n === 0 ? 1 : 0;
      if (this.trick === 3) { this.trick = 0; this.find('order', e.x, e.y); }
    } else if (/^slot\d$/.test(e.id)) {
      const n = +e.id[4]; this.slot = n === this.slot ? this.slot + 1 : n === 0 ? 1 : 0;
      if (this.slot === 3) { this.slot = 0; this.find('slots', e.x, e.y); }
    } else if (e.id === 'hollow') {
      // It takes a few knocks, fewer once you know.
      if (this.g.time - this.knocked > 25) this.knocks = 0;
      this.knocked = this.g.time;
      if (++this.knocks < (this.found.has('shell') ? 2 : 4)) { this.g.say(['Did that sound hollow?', 'Definitely hollow', 'It is cracking'][this.knocks - 1]); this.g.cue('knock', this.knocks); }
      else { this.knocks = 0; this.g.world.sendBall(e.ball, 'shell'); this.g.cue('shieldBreak'); this.find('shell', e.x, e.y); }
    }
  }
}
