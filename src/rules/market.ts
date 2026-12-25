import type { Rng } from '../rng';

export interface Candle { o: number; h: number; l: number; c: number }
export type MarketState = 'normal' | 'bull' | 'bear';
export const MAX_CANDLES = 44;
const CANDLE_SECONDS = 3, TICK = 1 / 12;

/** The stock price on the big board. Good play pushes it up; quiet spells and drains pull it down. */
export class Market {
  candles: Candle[] = [];
  price = 100;
  open = 100;
  /** -100 (panic) to 100 (euphoria). */
  sentiment = 0;
  state: MarketState = 'normal';
  stateLeft = 0;
  /** Goes up whenever the chart needs redrawing. */
  version = 0;
  private candleT = 0; private tickT = 0; private shock = 0;

  constructor(private rng: Rng) { this.reset(); }

  reset(): void {
    this.sentiment = 0; this.state = 'normal'; this.stateLeft = 0; this.shock = 0; this.candleT = 0;
    this.candles.length = 0;
    let p = 88 + this.rng.next() * 8;
    for (let i = 0; i < MAX_CANDLES; i++) {
      const o = p, c = o * (1 + (this.rng.next() - 0.47) * 0.045);
      this.candles.push({ o, c, h: Math.max(o, c) * (1 + this.rng.next() * 0.012), l: Math.min(o, c) * (1 - this.rng.next() * 0.012) });
      p = c;
    }
    this.price = p; this.open = p; this.version++;
  }
  hit(amount: number): void {
    this.sentiment = Math.max(-100, Math.min(100, this.sentiment + amount));
    this.shock += amount * 0.00085;
  }
  /** Returns the new state when it changes. */
  update(dt: number, live: boolean): MarketState | null {
    this.tickT += dt;
    if (this.tickT >= TICK) { this.tickT -= TICK; this.tick(); }
    if (!live) return null;
    if (this.state === 'normal') {
      this.sentiment -= (this.sentiment > 0 ? 1.7 : 0.6) * dt;
      if (this.sentiment >= 75) return this.enter('bull', 30);
      if (this.sentiment <= -75) return this.enter('bear', 30);
      return null;
    }
    this.stateLeft -= dt;
    if (this.stateLeft <= 0) return this.enter('normal', 0);
    return null;
  }
  enter(state: MarketState, seconds: number): MarketState {
    const was = this.state;
    this.state = state; this.stateLeft = seconds;
    if (state === 'normal') this.sentiment = was === 'bull' ? 10 : -10;
    else this.sentiment = state === 'bull' ? 100 : -100;
    return state;
  }
  get change(): number { return (this.price / this.open - 1) * 100; }

  private tick(): void {
    const drift = this.sentiment * 0.0000085, pull = (110 - this.price) * 0.0000045;
    const take = this.shock * 0.35; this.shock -= take;
    this.price *= 1 + drift + pull + take + (this.rng.next() - 0.5) * 0.0075;
    this.price = Math.max(12, Math.min(980, this.price));
    const k = this.candles[this.candles.length - 1];
    k.c = this.price; k.h = Math.max(k.h, this.price); k.l = Math.min(k.l, this.price);
    this.candleT += TICK;
    if (this.candleT >= CANDLE_SECONDS) {
      this.candleT = 0;
      const next = this.candles.shift()!;
      next.o = next.h = next.l = next.c = this.price;
      this.candles.push(next);
    }
    this.version++;
  }
}
