import { allKeys, BPM, CHORDS, chordTone, Conductor, rootOf, type Scene } from './music';

/** All sound is generated in code at start-up, then played from memory with no delay. */
type Gen = (t: number, i: number) => number;
const TAU = Math.PI * 2;
const env = (t: number, a: number, d: number) => (t < a ? t / a : Math.exp(-(t - a) / d));
const sin = (f: number, t: number) => Math.sin(TAU * f * t);
const noise = () => Math.random() * 2 - 1;
const saw = (f: number, t: number) => 2 * ((f * t) % 1) - 1;
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const bellTone = (f: number, t: number, d: number) =>
  (sin(f, t) + 0.6 * sin(f * 2.01, t) * Math.exp(-t / (d * 0.6)) + 0.45 * sin(f * 2.99, t) * Math.exp(-t / (d * 0.4)) + 0.25 * sin(f * 4.17, t) * Math.exp(-t / (d * 0.25))) * Math.exp(-t / d);

/** Bells and brass are made once every four semitones, and the notes between are reached by playing them slightly faster or slower. */
const FIRST = 52, LAST = 104, GAP = 4;
const VOICES = { short: 0.07, mid: 0.15, long: 0.36, brass: 0 } as const;
/** Effects that play notes from whatever chord the band is on: when each note starts, and how many chord notes up from the base. */
interface Tune { voice: keyof typeof VOICES; vol: number; base: number; notes: [number, number][] }
const run = (n: number, gap: number, at = 0): [number, number][] => Array.from({ length: n }, (_, i) => [at + i * gap, i]);
const TUNES: Record<string, Tune> = {
  bumper: { voice: 'short', vol: 0.15, base: 84, notes: [[0, 0]] },
  target: { voice: 'short', vol: 0.38, base: 76, notes: [[0, 0]] },
  lane: { voice: 'mid', vol: 0.3, base: 84, notes: run(2, 0.05) },
  shot: { voice: 'mid', vol: 0.24, base: 72, notes: run(3, 0.06) },
  combo: { voice: 'mid', vol: 0.3, base: 77, notes: run(3, 0.045) },
  award: { voice: 'long', vol: 0.28, base: 76, notes: run(4, 0.07) },
  kaching: { voice: 'long', vol: 0.22, base: 95, notes: run(2, 0.1, 0.07) },
  jackpot: { voice: 'long', vol: 0.3, base: 72, notes: run(7, 0.085) },
  bossCrit: { voice: 'mid', vol: 0.23, base: 81, notes: run(2, 0.05) },
  secret: { voice: 'long', vol: 0.3, base: 76, notes: [[0, 0], [0.11, 2], [0.22, 1], [0.33, 3], [0.44, 5], [0.62, 4], [0.62, 6]] },
  ping: { voice: 'long', vol: 0.3, base: 88, notes: [[0, 0]] },
  parry: { voice: 'mid', vol: 0.25, base: 88, notes: [[0, 0]] },
  vault: { voice: 'long', vol: 0.2, base: 67, notes: run(2, 0.28) },
  bull: { voice: 'brass', vol: 0.45, base: 55, notes: run(4, 0.09) },
  promotion: { voice: 'brass', vol: 0.62, base: 64, notes: [[0, 0], [0.14, 1], [0.28, 2], [0.42, 1], [0.42, 3], [0.42, 4]] },
  victory: { voice: 'brass', vol: 0.55, base: 60, notes: [[0, 0], [0.16, 1], [0.32, 2], [0.48, 3], [0.8, 2], [0.96, 3], [1.12, 4], [1.28, 5], [1.28, 3], [1.28, 1], [1.28, 6]] },
};
/** Effects that are one pitched sound. The number is the note they were made at; they are moved to the nearest chord note above the base, or its root. */
const PITCHED: Record<string, { made: number; base: number; root?: boolean }> = {
  candle: { made: 84, base: 76 }, bell: { made: 83, base: 81 }, fed: { made: 72, base: 67, root: true },
};
/** How far ahead of the speakers the band is written, in seconds. Long enough to ride out a slow frame. */
const AHEAD = 0.18;

export class Sound {
  private ctx: AudioContext | null = null;
  private sfx!: GainNode; private musicGain!: GainNode; private musicFilter!: BiquadFilterNode;
  private bank = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();
  private band = new Map<string, { buffer: AudioBuffer; at: number; dur: number }>();
  private conductor = new Conductor(); private nextAt = 0; private cut = 9000;
  /** The chord playing now, and those written but not yet heard. */
  private chords: { at: number; chord: number[] }[] = [{ at: 0, chord: CHORDS.calm[2] }];
  /** What the band last played, for tests. */
  heard = { section: 'calm', level: 0, steps: 0, late: 0 };
  private roll!: GainNode; private rollF!: BiquadFilterNode;
  private voices = 0;
  sfxVol = 0.8; musicVol = 0.4;

  async init(make: () => AudioContext = () => new AudioContext({ latencyHint: 'interactive' })): Promise<void> {
    try {
      const ctx = this.ctx = make();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
      comp.connect(ctx.destination);
      this.sfx = ctx.createGain(); this.sfx.connect(comp);
      this.musicFilter = ctx.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 9000;
      this.musicGain = ctx.createGain(); this.musicFilter.connect(this.musicGain); this.musicGain.connect(comp);
      this.buildBank();
      const n = this.make(2, () => noise() * 0.5), src = ctx.createBufferSource(); src.buffer = n; src.loop = true;
      this.rollF = ctx.createBiquadFilter(); this.rollF.type = 'bandpass'; this.rollF.frequency.value = 240; this.rollF.Q.value = 0.8;
      this.roll = ctx.createGain(); this.roll.gain.value = 0; src.connect(this.rollF); this.rollF.connect(this.roll); this.roll.connect(this.sfx); src.start();
      this.volumes(this.sfxVol, this.musicVol);
      await this.renderBand();
      this.nextAt = ctx.currentTime + 0.1;
      setInterval(() => this.pump(), 40);
    } catch (e) { console.warn('Sound is unavailable, playing silently.', e); this.ctx = null; }
  }
  resume(): void { if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {}); }
  volumes(sfx: number, music: number): void {
    this.sfxVol = sfx; this.musicVol = music;
    if (!this.ctx) return;
    this.sfx.gain.setTargetAtTime(sfx * sfx, this.ctx.currentTime, 0.02);
    this.musicGain.gain.setTargetAtTime(music * music * 2.2, this.ctx.currentTime, 0.05);
  }
  /** Tells the band what the game is doing. Call it every frame: changes land in time with the music. */
  follow(scene: Scene): void {
    this.conductor.want = scene;
    if (!this.ctx || scene.cut === this.cut) return;
    this.cut = scene.cut; this.musicFilter.frequency.setTargetAtTime(scene.cut, this.ctx.currentTime, 0.25);
  }
  /** Writes the next moments of music. */
  pump(): void {
    const ctx = this.ctx; if (!ctx || !this.band.size) return;
    const now = ctx.currentTime;
    // After a long stall, carry on from here instead of rushing to catch up.
    if (this.nextAt < now) { this.heard.late++; this.nextAt = now + 0.03; }
    while (this.nextAt < now + AHEAD) {
      const s = this.conductor.next(), t = this.nextAt;
      if (s.step === 0) this.chords.push({ at: t, chord: s.chord });
      for (const h of s.hits) this.strike(h.key, t, h.vol);
      if (s.riser) this.strike('riser', t, 1, s.riser * s.dur);
      this.heard.section = s.section; this.heard.level = s.level; this.heard.steps++;
      this.nextAt += s.dur;
    }
  }
  /** last plays only the final seconds of a sound. */
  private strike(key: string, t: number, vol: number, last = 0): void {
    const b = this.band.get(key); if (!b) return;
    const s = this.ctx!.createBufferSource(), g = this.ctx!.createGain(), skip = last ? Math.max(0, b.dur - last) : 0;
    s.buffer = b.buffer; g.gain.value = vol; s.connect(g); g.connect(this.musicFilter); s.onended = () => { s.disconnect(); g.disconnect(); };
    s.start(t, b.at + skip, b.dur - skip);
  }
  private chord(now: number): number[] {
    while (this.chords.length > 1 && this.chords[1].at <= now) this.chords.shift();
    return this.chords[0].chord;
  }
  rolling(speed: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.roll.gain.setTargetAtTime(Math.min(0.2, speed * 0.0008), t, 0.04);
    this.rollF.frequency.setTargetAtTime(160 + Math.min(700, speed * 2), t, 0.05);
  }
  /** up climbs that many chord notes, for effects that play in tune with the music. */
  play(name: string, vol = 1, rate = 1, up = 0): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.025) return;
    this.last.set(name, now);
    const chord = this.chord(now), tune = TUNES[name], pitched = PITCHED[name];
    if (pitched) rate = 2 ** ((chordTone(pitched.root ? [rootOf(chord)] : chord, pitched.base, up) - pitched.made) / 12);
    const body = this.bank.get(name); if (body) this.fire(body, now, vol, rate);
    if (tune) for (const [at, i] of tune.notes) {
      const n = chordTone(chord, tune.base, i + up), made = Math.min(LAST, FIRST + Math.round((n - FIRST) / GAP) * GAP);
      const b = this.bank.get(tune.voice + made); if (b) this.fire(b, now + at, vol * tune.vol, 2 ** ((n - made) / 12));
    }
  }
  private fire(b: AudioBuffer, t: number, vol: number, rate: number): void {
    if (this.voices > 40) return;
    const s = this.ctx!.createBufferSource(), g = this.ctx!.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.sfx);
    this.voices++; s.onended = () => { this.voices--; s.disconnect(); g.disconnect(); };
    s.start(t);
  }

  private make(dur: number, fn: Gen): AudioBuffer {
    const sr = this.ctx!.sampleRate, n = Math.floor(sr * dur), b = this.ctx!.createBuffer(1, n, sr), d = b.getChannelData(0), fade = Math.min(n, 300);
    for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, fn(i / sr, i))) * Math.min(1, (n - i) / fade);
    return b;
  }
  private buildBank(): void {
    const S = (name: string, dur: number, fn: Gen) => this.bank.set(name, this.make(dur, fn));
    let lp = 0; const low = (x: number, k: number) => (lp += (x - lp) * k);
    S('flipUp', 0.1, t => (low(noise(), 0.35) * 0.9 + sin(150 - t * 500, t) * 0.8) * env(t, 0.001, 0.016));
    S('flipDown', 0.08, t => (low(noise(), 0.22) * 0.6 + sin(105, t) * 0.4) * env(t, 0.001, 0.013) * 0.6);
    S('hit', 0.09, t => (low(noise(), 0.3) * 0.5 + sin(330, t) * 0.4) * env(t, 0.001, 0.014));
    S('wall', 0.07, t => (sin(880, t) * 0.25 + sin(1430, t) * 0.12 + low(noise(), 0.4) * 0.3) * env(t, 0.001, 0.013));
    S('ball', 0.09, t => (sin(2350, t) + 0.5 * sin(3900, t)) * env(t, 0.0005, 0.013) * 0.35);
    S('bumper', 0.32, t => (sin(210 * Math.exp(-t * 11) + 60, t) * 0.9 + noise() * 0.25 * Math.exp(-t / 0.008)) * env(t, 0.001, 0.055));
    S('sling', 0.16, t => (sin(330 * Math.exp(-t * 16) + 90, t) * 0.7 + low(noise(), 0.5) * 0.5) * env(t, 0.001, 0.03));
    S('spin', 0.05, t => (sin(1760, t) * 0.35 + noise() * 0.15) * env(t, 0.0005, 0.009));
    S('target', 0.22, t => low(noise(), 0.4) * 0.3 * Math.exp(-t / 0.01));
    S('candle', 0.3, t => (saw(392 + Math.min(1, t * 16) * 131.25, t) * 0.12 + bellTone(1046, t, 0.09) * 0.32) * env(t, 0.002, 0.12) + low(noise(), 0.3) * 0.4 * Math.exp(-t / 0.012));
    S('shot', 0.5, t => low(noise(), 0.05 + t * 0.5) * 0.5 * env(t, 0.12, 0.12));
    S('rampUp', 0.35, t => low(noise(), 0.06 + t * 0.4) * 0.45 * env(t, 0.1, 0.09));
    S('drop', 0.14, t => (sin(620, t) * 0.25 + low(noise(), 0.3) * 0.5) * env(t, 0.001, 0.025));
    // Cash register: the drawer's clunk. Its two bells are in TUNES.
    S('kaching', 0.15, t => low(noise(), 0.5) * 0.5 * Math.exp(-t / 0.018));
    // The opening bell of the exchange, rung quickly
    S('bell', 2.4, t => { let v = 0; for (let k = 0; k < 7; k++) { const u = t - k * 0.13; if (u > 0) v += bellTone(988, u, 0.42) * 0.13; } return v; });
    S('drain', 1.5, t => { const f = 330 * 2 ** (-Math.floor(t / 0.2) / 6); return t > 1.2 ? 0 : low(saw(f, t), 0.18) * 0.4 * Math.exp(-(t % 0.2) / 0.16); });
    S('tilt', 1, t => Math.sign(sin(98, t)) * 0.22 * (t < 0.85 ? 1 : 0) + low(noise(), 0.1) * 0.2);
    S('warn', 0.35, t => Math.sign(sin(392, t)) * 0.13 * (t % 0.16 < 0.09 ? 1 : 0));
    S('fed', 1.1, t => (sin(65, t) + 0.5 * sin(98, t)) * 0.5 * env(t, 0.01, 0.32) + bellTone(523, t, 0.4) * 0.16);
    S('kick', 0.2, t => (sin(120 * Math.exp(-t * 9) + 50, t) + low(noise(), 0.4) * 0.5) * env(t, 0.001, 0.045));
    S('plunge', 0.35, t => (sin(90 + 60 * Math.exp(-t * 20), t) * 0.8 + low(noise(), 0.35) * 0.7) * env(t, 0.001, 0.055));
    S('pull', 0.14, t => low(noise(), 0.12) * 0.45 * env(t, 0.03, 0.04));
    S('nudge', 0.18, t => sin(58, t) * 0.9 * env(t, 0.004, 0.05));
    S('swan', 1.6, t => (sin(233, t) + sin(247, t) + 0.6 * sin(117, t)) * 0.2 * env(t, 0.3, 0.45));
    S('bear', 1.7, t => low(saw(midi(43) * 2 ** (-t / 4), t) + saw(midi(46) * 2 ** (-t / 4), t), 0.09) * 0.4 * env(t, 0.06, 0.55));
    // The bears
    S('roar', 1.9, t => { const f = 92 - t * 22 + sin(23, t) * 9; return low(saw(f, t) * 0.7 + saw(f * 1.51, t) * 0.4 + noise() * 0.75, 0.13) * 0.95 * env(t, 0.16, 0.6); });
    S('bossHit', 0.4, t => (sin(150 * Math.exp(-t * 9) + 48, t) * 0.9 + low(noise(), 0.3) * 0.7 * Math.exp(-t / 0.03)) * env(t, 0.001, 0.09) + low(saw(118 - t * 60, t), 0.2) * 0.25 * env(t, 0.03, 0.1));
    S('bossCrit', 0.6, t => (sin(190 * Math.exp(-t * 8) + 46, t) + low(noise(), 0.5) * 0.8 * Math.exp(-t / 0.03)) * env(t, 0.001, 0.11));
    S('stomp', 0.8, t => (sin(52 * Math.exp(-t * 3) + 24, t) * 1.1 + low(noise(), 0.08) * 0.9) * env(t, 0.002, 0.2));
    S('throw', 0.35, t => low(noise(), 0.1 + t) * 0.6 * env(t, 0.09, 0.08));
    S('parry', 0.4, t => (sin(1500 + t * 1800, t) * 0.2 + low(noise(), 0.6) * 0.45 * Math.exp(-t / 0.02)) * env(t, 0.001, 0.1));
    S('freeze', 0.8, t => (bellTone(2637, t, 0.3) * 0.2 + bellTone(2217, Math.max(0, t - 0.07), 0.3) * 0.2 + noise() * 0.06 * Math.exp(-t / 0.05)));
    S('smash', 0.4, t => (low(noise(), 0.55) * 0.8 + sin(240, t) * 0.3) * env(t, 0.001, 0.06));
    S('vault', 1.1, t => (sin(74, t) * 0.7 + low(noise(), 0.12) * 0.6) * env(t, 0.004, 0.13));
    // The Whale sings, the Swan shrieks, and what the floors themselves sound like
    S('whale', 2.4, t => { const f = 130 + sin(0.9, t) * 45 + sin(5, t) * 5; return low(sin(f, t) * 0.7 + sin(f * 2.02, t) * 0.35 + saw(f * 0.5, t) * 0.3, 0.3) * 0.9 * env(t, 0.3, 0.8); });
    S('shriek', 1.5, t => { const f = 820 - t * 300 + sin(31, t) * 70; return low(saw(f, t) * 0.6 + saw(f * 1.34, t) * 0.4 + noise() * 0.5, 0.4) * 0.5 * env(t, 0.05, 0.4); });
    S('splash', 1, t => low(noise(), 0.12 + 0.35 * Math.exp(-t * 5)) * 1.1 * env(t, 0.02, 0.22) + sin(170 - t * 90, t) * 0.35 * env(t, 0.004, 0.1));
    S('gust', 1.9, t => low(noise(), 0.05 + 0.09 * Math.sin(Math.min(1, t / 1.9) * Math.PI)) * 1.3 * Math.sin(Math.min(1, t / 1.9) * Math.PI));
    S('zoom', 0.9, t => (low(noise(), 0.1 + t * 0.5) * 0.5 + saw(90 + t * 210, t) * 0.1) * env(t, 0.12, 0.25));
    S('tunnel', 1, t => low(noise(), 0.035) * 2 * env(t, 0.08, 0.3) + sin(62, t) * 0.4 * (0.6 + 0.4 * sin(11, t)) * env(t, 0.05, 0.3));
    S('motor', 2, t => low(saw(55 + Math.min(1, t * 2) * 30, t) + saw(82 + Math.min(1, t * 2) * 45, t) * 0.5, 0.12) * 0.55 * env(t, 0.2, 0.7));
    S('chopper', 2.2, t => low(noise(), 0.1) * 1.4 * Math.max(0, sin(13, t)) ** 2 * env(t, 0.25, 0.75) + sin(72, t) * 0.25 * Math.max(0, sin(13, t)) * env(t, 0.25, 0.75));
    S('gong', 1.5, t => (sin(174, t) * 0.5 + sin(391, t) * 0.32 * Math.exp(-t * 2) + sin(612, t) * 0.24 * Math.exp(-t * 4) + low(noise(), 0.5) * 0.4 * Math.exp(-t / 0.01)) * env(t, 0.001, 0.4));
    S('snort', 1, t => low(noise(), 0.16) * 1.2 * env(t % 0.45, 0.03, 0.1) + low(saw(96 - t * 20, t), 0.12) * 0.5 * env(t, 0.05, 0.3));
    S('door', 0.16, t => low(noise(), 0.09) * 0.9 * env(t, 0.03, 0.035));
    S('fallen', 2.6, t => low(saw(120 * 2 ** (-t * 0.9), t) + noise() * 0.6, 0.12) * 0.8 * env(t, 0.05, 0.7) + sin(40, t) * 0.5 * env(t, 0.9, 0.5));
    for (let n = FIRST; n <= LAST; n += GAP) {
      const f = midi(n);
      for (const v of ['short', 'mid', 'long'] as const) if (n >= 64) S(v + n, VOICES[v] * 5, t => bellTone(f, t, VOICES[v]) * Math.min(1, t * 400));
      if (n <= 88) S('brass' + n, 1.8, t => low(saw(f, t) + saw(f * 1.005, t), 0.35) * 0.2 * env(t, 0.012, 0.42));
    }
    S('click', 0.05, t => sin(1200, t) * 0.25 * env(t, 0.001, 0.009));
    S('tick', 0.03, t => sin(1900, t) * 0.18 * env(t, 0.0005, 0.005));
  }

  /** Makes every note the band can play, off the main thread, laid end to end in one recording. */
  private async renderBand(): Promise<void> {
    const sr = this.ctx!.sampleRate, keys = [...allKeys(), 'riser'];
    const length = (key: string): number => {
      const [kind, sec] = key.split(':'), beat = 60 / BPM[sec === 'boss' ? 'boss' : 'calm'];
      return ({ pad: beat * 3.95, bass: beat * 0.42, arpL: beat * 0.24, arpR: beat * 0.24, kick: 0.21, snare: 0.13, hat: 0.045, tick: 0.03, open: 0.16, riser: 2.2 } as Record<string, number>)[kind];
    };
    let end = 0; const spots = keys.map(key => { const at = end, dur = length(key); end += dur + 0.05; return { key, at, dur }; });
    const c = new OfflineAudioContext(2, Math.ceil(end * sr), sr);
    const out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination);
    const nb = c.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = noise();
    const note = (type: OscillatorType, n: number, t: number, d: number, vol: number, cut: number, pan = 0, det = 0) => {
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner();
      o.type = type; o.frequency.value = midi(n); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.3), t + d); p.pan.value = pan;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + d * 0.55); g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(f); f.connect(g); g.connect(p); p.connect(out); o.start(t); o.stop(t + d);
    };
    const hiss = (t: number, d: number, vol: number, hp: number) => {
      const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hp;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(f); f.connect(g); g.connect(out); s.start(t, (t * 7.3) % 0.5, d);
    };
    for (const { key, at: t, dur: d } of spots) {
      const [kind, sec, num] = key.split(':'), boss = sec === 'boss', n = +num;
      if (kind === 'pad') for (const m of CHORDS[boss ? 'boss' : 'calm'][n]) for (const det of [-7, 7]) note('sawtooth', m, t, d, 0.032, 1500, det / 12, det);
      else if (kind === 'bass') note('sawtooth', n, t, d, boss ? 0.3 : 0.26, boss ? 1100 : 650);
      else if (kind === 'arpL' || kind === 'arpR') note('triangle', n, t, d, 0.085, 4200, kind === 'arpR' ? 0.35 : -0.35);
      else if (kind === 'hat') hiss(t, d, 0.1, 8000);
      else if (kind === 'tick') hiss(t, d, 0.06, 9000);
      else if (kind === 'open') hiss(t, d, 0.13, 7000);
      else if (kind === 'snare') hiss(t, d, 0.2, 1700);
      else if (kind === 'kick') {
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.09); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(out); o.start(t); o.stop(t + d);
      } else if (kind === 'riser') {
        const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4;
        f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + d); g.gain.setValueAtTime(0.004, t); g.gain.exponentialRampToValueAtTime(0.22, t + d - 0.02); g.gain.linearRampToValueAtTime(0, t + d);
        s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d);
      }
    }
    const buffer = await c.startRendering();
    for (const { key, at, dur } of spots) this.band.set(key, { buffer, at, dur });
  }
}
