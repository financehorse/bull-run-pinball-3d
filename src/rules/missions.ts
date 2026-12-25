import { BOSSES } from './boss';
import { SHOTS, type Lamp, type Shot } from './types';
import { ZONE_NAMES } from '../table/base';

export interface MissionState { count: number; mask: number }
export interface Mission {
  name: string;
  goal: string;
  total: number;
  reward: number;
  /** Which boss this stage is, if it is one. */
  boss?: number;
  /** Shots to light on the table right now. */
  lit(s: MissionState): readonly Lamp[];
  /** Handles one game event and returns true if it made progress. */
  on(ev: string, s: MissionState): boolean;
  /** What to do next, for missions with stages. */
  hint?(s: MissionState): string;
}
const count = (match: (ev: string) => boolean) => (ev: string, s: MissionState) => {
  if (!match(ev)) return false;
  s.count++;
  return true;
};
/** Two steps, in order. */
const steps = (a: string, b: string) => (e: string, s: MissionState) => {
  if (e !== (s.count === 0 ? a : b)) return false;
  s.count++;
  return true;
};
const NONE: readonly Lamp[] = [];
const boss = (i: number): Mission => ({
  name: BOSSES[i].name, goal: { bear: 'Hit the bear in the Penthouse. Lit shots hurt him too.', whale: 'Hit the Whale in the Dark Pool. Lit shots hurt him too.', swan: 'Hit the Swan on the Rooftop. Lit shots hurt her too.' }[BOSSES[i].species], total: 1, reward: BOSSES[i].reward, boss: i,
  lit: () => SHOTS, on: count(e => e === 'bossDown'),
});

/** Every shot in a list once, in any order. */
const each = (list: readonly Shot[], need = list.length) => ({
  lit: (s: MissionState): readonly Lamp[] => list.filter((_, i) => !(s.mask & (1 << i))),
  total: need,
  on: (e: string, s: MissionState) => {
    const i = list.indexOf(e as Shot);
    if (i < 0 || s.mask & (1 << i)) return false;
    s.mask |= 1 << i; s.count++; return true;
  },
});

/** The career. Every fourth stage is a boss; the last entry is the victory lap, which repeats. */
export const MISSIONS: Mission[] = [
  { name: 'Coffee Run', goal: 'Hit the bumpers 15 times', total: 15, reward: 250_000,
    lit: () => NONE, on: count(e => e.startsWith('bumper')) },
  { name: 'Pump the Volume', goal: 'Spin the Volume spinner 15 times', total: 15, reward: 500_000,
    lit: () => ['orbitL'], on: count(e => e === 'spin') },
  { name: 'Technical Breakout', goal: 'Turn 3 candlesticks green', total: 3, reward: 750_000,
    lit: () => ['candles'], on: count(e => e === 'candle') },
  boss(0),
  { name: 'Earnings Season', goal: 'Light E-P-S, then report to the Fed', total: 2, reward: 1_000_000,
    lit: s => (s.count === 0 ? ['eps'] : ['fed']), on: steps('epsBank', 'fed'),
    hint: s => (s.count === 0 ? 'Light E-P-S on the left wall' : 'Now shoot the Fed') },
  { name: 'Off the Books', goal: 'Get into the Dark Pool, then hit 2 of D-A-R-K', total: 3, reward: 1_500_000,
    lit: s => (s.count === 0 ? ['fed'] : ['dark']),
    on: (e, s) => { if (e !== (s.count === 0 ? 'zone4' : 'dark')) return false; s.count++; return true; },
    hint: s => (s.count === 0 ? 'The Fed has a trapdoor' : 'Dark Pool: hit D-A-R-K') },
  { name: 'The Commute', goal: 'Ride the Subway, the Express Line and the Elevator', reward: 1_500_000,
    ...each(['subway', 'orbitR', 'elevator']) },
  boss(1),
  { name: 'Corner Office', goal: 'Light G-O-L-D in the Penthouse, then crack the Vault', total: 2, reward: 2_000_000,
    lit: s => (s.count === 0 ? ['gold', 'orbitR', 'moonshot'] : ['vault']), on: steps('goldBank', 'vault'),
    hint: s => (s.count === 0 ? 'Penthouse: light G-O-L-D' : 'Penthouse: shoot the Vault') },
  { name: 'Hostile Takeover', goal: 'Shoot each ramp twice', total: 4, reward: 2_000_000,
    lit: s => [...((s.mask & 3) < 2 ? ['rampL' as const] : []), ...((s.mask >> 2) < 2 ? ['rampR' as const] : [])],
    on: (e, s) => {
      if (e === 'rampL' && (s.mask & 3) < 2) { s.mask += 1; s.count++; return true; }
      if (e === 'rampR' && (s.mask >> 2) < 2) { s.mask += 4; s.count++; return true; }
      return false;
    } },
  { name: 'Going Public', goal: 'Light I-P-O on the Rooftop, then land on the Helipad', total: 2, reward: 3_000_000,
    lit: s => (s.count === 0 ? ['ipo', 'corkscrew', 'crane', 'skybridge'] : ['helipad']), on: steps('ipoBank', 'helipad'),
    hint: s => (s.count === 0 ? 'Rooftop: light I-P-O' : 'Rooftop: hit the Helipad') },
  boss(2),
  { name: 'Investor Roadshow', goal: 'Make 6 different lit shots', reward: 4_000_000, ...each(SHOTS, 6) },
  { name: 'Squeeze the Shorts', goal: 'Collect 2 multiball jackpots', total: 2, reward: 5_000_000,
    lit: () => ['fed'], on: count(e => e === 'jackpot'),
    hint: () => 'Shoot the Fed for multiball, then the ramps' },
  { name: 'Thrill Seeker', goal: 'Ride 2 of: Corkscrew, Moonshot, Rollercoaster', reward: 5_000_000,
    ...each(['corkscrew', 'moonshot', 'coaster'], 2) },
  boss(3),
  { name: 'Buy Low, Sell High', goal: 'Bear Ramp, then Bull Ramp, twice', total: 4, reward: 5_000_000,
    lit: s => (s.count % 2 === 0 ? ['rampR'] : ['rampL']),
    on: (e, s) => { if (e === (s.count % 2 === 0 ? 'rampR' : 'rampL')) { s.count++; return true; } return false; },
    hint: s => (s.count % 2 === 0 ? 'Buy low: Bear Ramp' : 'Sell high: Bull Ramp') },
  { name: 'Global Offices', goal: 'Visit all five floors and districts', total: 5, reward: 7_500_000,
    lit: s => [...(s.mask & 2 ? [] : ['orbitL' as const, 'elevator' as const]), ...(s.mask & 4 ? [] : ['orbitR' as const, 'moonshot' as const]), ...(s.mask & 8 ? [] : ['corkscrew' as const, 'crane' as const]), ...(s.mask & 16 ? [] : ['fed' as const])],
    on: (e, s) => {
      if (!/^zone\d$/.test(e)) return false;
      const b = 1 << +e[4]; if (s.mask & b) return false;
      s.mask |= b; s.count++; return true;
    },
    hint: s => 'Still to visit: ' + ZONE_NAMES.filter((_, i) => !(s.mask & (1 << i))).slice(0, 2).join(', ') },
  { name: 'Bull Fighter', goal: 'Make the Golden Bull charge twice', total: 2, reward: 7_500_000,
    lit: () => ['bull'], on: count(e => e === 'bull') },
  boss(4),
  { name: 'Too Big to Fail', goal: 'Victory lap: make 12 lit shots', total: 12, reward: 25_000_000,
    lit: () => SHOTS, on: count(e => (SHOTS as readonly string[]).includes(e)) },
];
export const LAST = MISSIONS.length - 1;
/** The stage Squeeze the Shorts sits at: the Fed always starts multiball there. */
export const SQUEEZE_STAGE = MISSIONS.findIndex(m => m.name === 'Squeeze the Shorts');
/** The stage where the Fed's trapdoor is always open. */
export const SINK_STAGE = MISSIONS.findIndex(m => m.name === 'Off the Books');
/** Career stage of each boss. */
export const BOSS_STAGES = BOSSES.map((_, i) => MISSIONS.findIndex(m => m.boss === i));
