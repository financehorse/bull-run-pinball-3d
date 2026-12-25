/** The five multiballs. Each says how it starts, what is lit, and what each lit shot pays. */
import type { WorldEvent } from '../physics/world';
import type { Game } from './game';
import { money, PAY, shortMoney } from './scoring';
import { jackpots, SHOTS, type Jackpots, type Shot } from './types';

export type ModeId = 'squeeze' | 'bankRun' | 'liquidity' | 'ipoDay' | 'flashCrash';
export interface Mode {
  title: string; sub: string; news: string; over: string;
  /** Extra balls, and the pocket they pop out of. Without one they come up the plunger lane. */
  balls: number; from: string;
  save: number;
  lit(): Jackpots;
  /** A lit shot was made. Its light is already out. */
  hit(g: Game, shot: Shot, e: WorldEvent): void;
  board(g: Game): string;
}
const jackpot = (g: Game, e: WorldEvent, title = 'Jackpot', n: number = PAY.jackpot) => { g.banner(title, money(g.pay(n, e.x, e.y)), 'green'); g.cue('jackpot'); };
const superJackpot = (g: Game, e: WorldEvent, title = 'Super Jackpot', n: number = PAY.superJackpot) => { g.banner(title, money(g.pay(n, e.x, e.y)), 'gold'); g.cue('superJackpot'); };

export const MODES: Record<ModeId, Mode> = {
  squeeze: {
    title: 'Short Squeeze', sub: '3-ball multiball: ramps pay jackpots', news: 'SHORT SQUEEZE UNDERWAY, hedge fund asks for a quick word', over: 'Squeeze over',
    balls: 2, from: '', save: 15, lit: () => jackpots('rampL', 'rampR'),
    hit(g, shot, e) {
      const j = g.jackpots;
      if (shot === 'fed') { j.rampL = j.rampR = true; superJackpot(g, e); return; }
      jackpot(g, e); if (!j.rampL && !j.rampR) j.fed = true;
    },
    board: g => (g.jackpots.fed ? 'Super Jackpot at the Fed' : 'Ramps pay jackpots'),
  },
  bankRun: {
    title: 'Bank Run', sub: '4-ball multiball: raid the Vault', news: 'BANK RUN: depositors form orderly queue, then a less orderly one', over: 'The bank has closed',
    balls: 3, from: 'vault', save: 18, lit: () => jackpots('vault', 'orbitL', 'orbitR', 'elevator', 'moonshot', 'skybridge'),
    hit(g, shot, e) {
      const j = g.jackpots;
      // The vault relights after a withdrawal elsewhere, or three gold targets.
      if (shot === 'vault') { superJackpot(g, e, 'Vault Cracked', g.vaultPot); g.vaultPot = PAY.vaultPot; g.refill = 3; Object.assign(j, MODES.bankRun.lit(), { vault: false }); }
      else { j.vault = true; jackpot(g, e, 'Withdrawal'); }
    },
    board: g => (g.jackpots.vault ? `Raid the Vault: ${shortMoney(g.vaultPot)}` : 'Hit G-O-L-D to refill the Vault'),
  },
  liquidity: {
    title: 'Liquidity Event', sub: '4-ball multiball: the Dark Pool is flooding', news: 'LIQUIDITY EVENT: nobody can say whose money this is', over: 'The pool has drained',
    balls: 3, from: 'abyss', save: 18, lit: () => jackpots('hatch', 'fed', 'bull'),
    hit(g, shot, e) {
      const j = g.jackpots;
      if (shot === 'abyss') { superJackpot(g, e, 'Deep Liquidity'); Object.assign(j, MODES.liquidity.lit()); return; }
      jackpot(g, e, 'Dark Jackpot'); if (!j.hatch && !j.fed && !j.bull) j.hatch = j.fed = true;
      j.abyss = true;
    },
    board: g => (g.jackpots.abyss ? 'Super Jackpot in the Abyss' : 'Hatch, Fed and Bull pay jackpots'),
  },
  ipoDay: {
    title: 'IPO Day', sub: '3-ball multiball: ring every bell on the way down', news: 'IPO DAY: company with no product now worth more than France', over: 'Lock-up period begins',
    balls: 2, from: 'helipad', save: 16, lit: () => jackpots('coaster', 'corkscrew', 'crane', 'skybridge'),
    hit(g, shot, e) {
      const j = g.jackpots;
      if (shot === 'helipad') { superJackpot(g, e, 'Oversubscribed'); Object.assign(j, MODES.ipoDay.lit()); return; }
      jackpot(g, e, shot === 'coaster' ? 'To the Moon and Back' : 'Share Price Pops'); j.helipad = true;
    },
    board: g => (g.jackpots.helipad ? 'Super Jackpot on the Helipad' : 'Every way up pays a jackpot'),
  },
  flashCrash: {
    title: 'Flash Crash', sub: 'Six balls. Every shot is lit.', news: 'FLASH CRASH: six months of volatility in ninety seconds', over: 'Trades reversed',
    balls: 5, from: '', save: 22, lit: () => jackpots(...SHOTS),
    hit(g, _shot, e) {
      g.crashPay += PAY.crashStep; jackpot(g, e, 'Crash Jackpot', g.crashPay);
      if (SHOTS.some(s => g.jackpots[s])) return;
      superJackpot(g, e, 'Total Wipeout', PAY.finale); Object.assign(g.jackpots, MODES.flashCrash.lit());
    },
    board: g => `Everything is lit: ${shortMoney(g.crashPay + PAY.crashStep)}`,
  },
};
