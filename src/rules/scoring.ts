/** Every dollar value in the game lives here. */
export const PAY = {
  bumper: [5_000, 10_000, 20_000, 40_000],
  sling: 1_000,
  candle: 10_000,
  eps: 7_500,
  epsBank: 100_000,
  topLane: 15_000,
  topLanes: 75_000,
  inlane: 5_000,
  outlane: 25_000,
  spin: 2_500,
  ramp: 75_000,
  orbit: 50_000,
  breakout: 250_000,
  skillShot: 250_000,
  jackpot: 1_000_000,
  superJackpot: 3_000_000,
  buyTheDip: 1_000_000,
  swanMax: 2_000_000,
  swanMin: 250_000,
  finale: 25_000_000,
  finaleShot: 1_000_000,
  elevator: 150_000,
  vaultShut: 25_000,
  lock: 150_000,
  gold: 15_000,
  goldBank: 200_000,
  /** Bank Run: what the vault pays at first, and what each gold target adds to it. */
  vaultPot: 1_000_000,
  vaultPotStep: 100_000,
  option: 15_000,
  optionsBank: 200_000,
  /** Options Expiry: every hit pays this, rising by the step each time. */
  expiry: 20_000,
  expiryStep: 4_000,
  expiryMax: 100_000,
  combo: 100_000,
  disc: 1_000,
  bossHit: 50_000,
  bossCrit: 150_000,
  bossParry: 200_000,
  paper: 25_000,
  // New on the 3D table
  subway: 75_000,
  corkscrew: 150_000,
  bull: 15_000,
  bullCharge: 250_000,
  moonshot: 125_000,
  crane: 200_000,
  crate: 15_000,
  skybridge: 150_000,
  coaster: 200_000,
  helipad: 75_000,
  hatch: 150_000,
  abyss: 75_000,
  ipo: 15_000,
  ipoBank: 250_000,
  dark: 15_000,
  darkBank: 250_000,
  fomo: 10_000,
  fomoBank: 200_000,
  door: 2_000,
  sonar: 2_000,
  crash: 5_000,
  crashLetter: 50_000,
  slot: [100_000, 50_000, 150_000],
  /** Flash Crash: each jackpot is worth this much more than the last. */
  crashStep: 250_000,
  secret: 1_000_000,
  allSecrets: 50_000_000,
};
export const LEVERAGE = [1, 2, 3, 5, 10];
/** One rank per career stage, plus the title you win by beating the last boss. */
export const RANKS = [
  'Intern', 'Analyst', 'Senior Analyst', 'Associate', 'Senior Associate', 'Vice President', 'Senior Vice President', 'Director',
  'Executive Director', 'Managing Director', 'Partner', 'Senior Partner', 'Fund Manager', 'Hedge Fund Titan', 'Market Maker', 'Activist Investor',
  'Chief Executive', 'Chairman', 'Central Banker', 'Master of the Universe', 'Wall Street Legend',
];

export function money(n: number): string {
  return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
export function shortMoney(n: number): string {
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(n % 1_000_000 ? (n % 100_000 ? 2 : 1) : 0) + 'M';
  if (n >= 1_000) return '$' + (n / 1_000).toFixed(n % 1_000 ? 1 : 0) + 'K';
  return '$' + n;
}
