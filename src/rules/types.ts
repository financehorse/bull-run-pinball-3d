import { DARKPOOL, MIDTOWN, PENTHOUSE, ROOFTOP, TRADING, type Zone } from '../table/base';
export const SHOTS = [
  'orbitL', 'rampL', 'fed', 'rampR', 'orbitR', 'elevator', 'subway',
  'corkscrew', 'bull', 'moonshot', 'crane',
  'skybridge', 'vault',
  'coaster', 'helipad',
  'hatch', 'abyss',
] as const;
export type Shot = (typeof SHOTS)[number];
/** Things a mission can ask the table to light. */
export type Lamp = Shot | 'candles' | 'eps' | 'gold' | 'ipo' | 'dark' | 'fomo';
export const SHOT_NAMES: Record<Shot, string> = {
  orbitL: 'Ticker Loop', rampL: 'Bull Ramp', fed: 'The Fed', rampR: 'Bear Ramp', orbitR: 'Express Line', elevator: 'Private Elevator', subway: 'Subway',
  corkscrew: 'Corkscrew', bull: 'Golden Bull', moonshot: 'Moonshot', crane: 'Crane', skybridge: 'Skybridge', vault: 'Vault',
  coaster: 'Rollercoaster', helipad: 'Helipad', hatch: 'Escape Hatch', abyss: 'Abyss',
};
/** Where each shot is made from. */
export const SHOT_ZONE: Record<Shot, Zone> = {
  orbitL: TRADING, rampL: TRADING, fed: TRADING, rampR: TRADING, orbitR: TRADING, elevator: TRADING, subway: TRADING,
  corkscrew: MIDTOWN, bull: MIDTOWN, moonshot: MIDTOWN, crane: MIDTOWN, skybridge: PENTHOUSE, vault: PENTHOUSE,
  coaster: ROOFTOP, helipad: ROOFTOP, hatch: DARKPOOL, abyss: DARKPOOL,
};
export type Jackpots = Record<Shot, boolean>;
export const jackpots = (...on: Shot[]): Jackpots => Object.fromEntries(SHOTS.map(s => [s, on.includes(s)])) as Jackpots;
