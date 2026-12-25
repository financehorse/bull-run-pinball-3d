/**
 * What the band plays. Nothing here touches the sound card, so all of it can be tested.
 * The music is written one sixteenth note at a time, just before it is heard, from what the game is doing.
 */
import { POOL, ROOF, STREET } from '../table/base';

export type Section = 'calm' | 'boss';
/** What the music should be doing. Level 0 is bass and chords, 1 adds drums, 2 and 3 the arpeggio, 4 is the whole band. 'song' is the title screen's own arrangement. */
export interface Scene { section: Section; level: number | 'song'; bpm: number; cut: number; /** Adds a high shimmer, for the Rooftop. */ air?: boolean }
/** One sound to start on this sixteenth. */
export interface Hit { key: string; vol: number }
export interface Step { hits: Hit[]; dur: number; bar: number; step: number; section: Section; level: number; chord: number[]; /** Sixteenths of build-up left, on the first step of a build. */ riser: number }

export const BPM: Record<Section, number> = { calm: 112, boss: 138 };
/** Am7 F C G for the table, and Em F Em D for the bears. */
export const CHORDS: Record<Section, number[][]> = {
  calm: [[57, 60, 64, 67], [57, 60, 65, 69], [55, 60, 64, 67], [55, 59, 62, 67]],
  boss: [[52, 55, 59, 64], [53, 57, 60, 65], [52, 55, 59, 64], [50, 54, 57, 62]],
};
const ROOTS: Record<Section, number[]> = { calm: [33, 29, 36, 31], boss: [40, 41, 40, 38] };
const BASS: Record<Section, number[]> = { calm: [0, 0, 0, 12, 0, 0, 0, 12], boss: [0, 0, 12, 0, 1, 0, 12, 7] };
const RIFF = [0, 2, 1, 3, 2, 1, 3, 2];
export const FULL = 4;

/** Everything that sounds on one sixteenth. During a build, a snare roll leads into the next bar. */
export function hits(section: Section, bar: number, step: number, level: number, building = false, air = false): Hit[] {
  const out: Hit[] = [], add = (key: string, vol = 1) => { out.push({ key, vol }); };
  const k = bar % 4, chord = CHORDS[section][k], boss = section === 'boss', beat = step % 4 === 0;
  if (step === 0) add(`pad:${section}:${k}`);
  if (step % 2 === 0) add(`bass:${section}:${ROOTS[section][k] + BASS[section][step / 2]}`);
  if (step % 4 === 2) add(level >= FULL ? 'open' : 'hat', level < 1 ? 0.6 : 1);
  if (level >= 1 && beat) add('kick');
  if (building) add('snare', 0.25 + step * 0.045);
  else if (level >= 1 && step % 8 === 4) add('snare');
  if (step % 2 && (boss || level >= FULL)) add('tick');
  if (level >= 3 || (level >= 2 && step % 2 === 0)) add(`arp${step % 2 ? 'R' : 'L'}:${section}:${chord[RIFF[step % 8]] + 12}`);
  // The full band adds an answering line an octave up.
  if (level >= FULL && step % 4 !== 0) add(`arp${step % 2 ? 'L' : 'R'}:${section}:${chord[RIFF[(step + 3) % 8]] + 24}`, 0.55);
  if (air && step % 4 === 2) add(`arpR:${section}:${chord[RIFF[(step + bar) % 8]] + 24}`, 0.5);
  return out;
}

/** Every sound the score can ask for, so they can all be made in advance. */
export function allKeys(): string[] {
  const s = new Set<string>();
  for (const sec of ['calm', 'boss'] as const) for (let b = 0; b < 4; b++) for (let i = 0; i < 16; i++) for (const l of [0, FULL]) for (const h of hits(sec, b, i, l, l === 0, true)) s.add(h.key);
  return [...s];
}

/**
 * Follows the wanted scene in musical time. Small lifts come in on the next beat. The full band and
 * the bears arrive on the next bar, after a drum roll. Calming down waits for the end of a two-bar phrase.
 */
export class Conductor {
  want: Scene = { section: 'calm', level: 'song', bpm: BPM.calm, cut: 9000 };
  private section: Section = 'calm'; private level = 1; private bpm = BPM.calm; private bar = 0; private step = 0; private building = false;

  next(): Step {
    const w = this.want, big = (w.section === 'boss' && this.section !== 'boss') || (w.level === FULL && this.level < FULL);
    if (this.step === 0) {
      if (big) this.enter(w); else if (w.section === this.section) this.settle(w, this.bar % 2 === 0);
      this.building = false;
    }
    if (this.step % 4 === 0 && w.section === 'calm' && this.section === 'boss') { this.enter(w); this.building = false; }
    let riser = 0;
    if (this.step > 0) {
      if (big && !this.building) { this.building = true; riser = 16 - this.step; }
      else if (!big) { this.building = false; if (this.step % 4 === 0) this.settle(w, false); }
    }
    this.bpm += (w.bpm - this.bpm) * (w.section === this.section ? 0.15 : 0);
    const { section, level, bar, step } = this;
    const out: Step = { hits: hits(section, bar, step, level, this.building, w.air), dur: 15 / this.bpm, bar, step, section, level, chord: CHORDS[section][bar % 4], riser };
    if (++this.step === 16) { this.step = 0; this.bar = (this.bar + 1) % 16; }
    return out;
  }
  private enter(w: Scene): void {
    if (w.section !== this.section) { this.section = w.section; this.bar = this.step = 0; this.bpm = w.bpm; }
    this.level = this.target(w);
  }
  private settle(w: Scene, mayFall: boolean): void {
    const l = this.target(w);
    if (l > this.level || mayFall) this.level = l;
  }
  /** The title screen builds up over sixteen bars. */
  private target(w: Scene): number { return w.level === 'song' ? (this.bar < 4 ? 1 : this.bar < 8 ? 2 : 3) : w.level; }
}

/** The parts of the game the music listens to. */
export interface Listen {
  phase: string; tilted: boolean; multiball: boolean; expiry: number; combo: number;
  market: { state: 'normal' | 'bull' | 'bear' }; boss: { active: boolean; state: string; phase: number };
}
/** energy rises with every hit and fades in quiet spells: see HEAT. floor is the one on show: the Dark Pool muffles the band and the Rooftop opens it up. */
export function sceneFor(g: Listen, energy: number, paused: boolean, floor = STREET): Scene {
  const boss = g.boss.active && g.boss.state !== 'die', live = g.phase === 'play' && !g.tilted;
  const m = g.phase === 'play' ? g.market.state : 'normal';
  let level: Scene['level'];
  if (g.phase === 'attract' || g.phase === 'over') level = 'song';
  else if (g.phase === 'bonus') level = 2;
  else if (!live) level = boss ? 1 : 0;
  else if (g.multiball || g.expiry > 0) level = FULL;
  else {
    level = energy > 1.3 || g.combo >= 3 ? 3 : energy > 0.45 || g.combo === 2 ? 2 : 1;
    if (m === 'bull') level = Math.min(3, level + 1);
    if (boss) level = Math.max(level, 2 + g.boss.phase);
  }
  const bpm = boss ? BPM.boss * (1 + g.boss.phase * 0.05) : BPM.calm * (m === 'bull' ? 1.06 : m === 'bear' ? 0.94 : 1);
  // A bear market muffles the band, but less so when there is a fight or a multiball to hear.
  const cut = paused ? 380 : m === 'bear' ? (boss || level === FULL ? 1600 : 520) : floor === POOL ? (boss || level === FULL ? 1900 : 900) : floor === ROOF ? 16000 : 9000;
  return { section: boss ? 'boss' : 'calm', level, bpm, cut, air: floor === ROOF && !paused };
}
/** How much each thing that happens warms the band up. */
export const HEAT: Record<string, number> = { shot: 0.6, bullHit: 0.2, bullCharge: 0.8, secret: 0.8, zone: 0.2, bumper: 0.09, sling: 0.05, target: 0.15, candle: 0.25, lane: 0.15, award: 0.5, bossHit: 0.3, bossCrit: 0.5, parry: 0.4 };
export const cool = (energy: number, dt: number): number => energy * Math.exp(-dt / 7);

export const rootOf = (chord: number[]): number => (['calm', 'boss'] as const).flatMap(s => CHORDS[s].map((c, i) => c === chord ? ROOTS[s][i] : -1)).find(n => n >= 0) ?? chord[0];
/** The i-th note of the chord, counting up from the first one at or above base. */
export function chordTone(chord: number[], base: number, i: number): number {
  const pcs = new Set(chord.map(n => n % 12));
  for (let n = base; ; n++) if (pcs.has(n % 12) && i-- <= 0) return n;
}
