export type QualitySetting = 'auto' | 'high' | 'medium' | 'low';
export const LEVEL = { low: 0, medium: 1, high: 2 } as const;

/** Every option the Graphics menu offers, first one the default. 'preset' leaves the choice to the preset above it. */
export const OPTIONS = {
  bloom: ['preset', 'off', 'soft', 'normal', 'strong'],
  shadows: ['preset', 'off', 'low', 'medium', 'high'],
  smoothing: ['preset', 'off', '2x', '4x', '8x'],
  resolution: ['preset', '50%', '75%', '100%'],
  sparks: ['normal', 'off', 'few', 'extra'],
} as const;
export type Graphics = { -readonly [K in keyof typeof OPTIONS]: (typeof OPTIONS)[K][number] };
export const plainGraphics = (): Graphics => ({ bloom: 'preset', shadows: 'preset', smoothing: 'preset', resolution: 'preset', sparks: 'normal' });

/** What to draw at a preset level, once the player's own choices are applied on top. */
export function resolve(level: number, g: Graphics): { bloom: number; shadows: number; samples: number; resolution: number; sparks: number } {
  return {
    bloom: g.bloom === 'preset' ? (level > 0 ? 0.24 : 0) : { off: 0, soft: 0.12, normal: 0.24, strong: 0.5 }[g.bloom],
    shadows: g.shadows === 'preset' ? [512, 1024, 2048][level] : { off: 0, low: 512, medium: 1024, high: 2048 }[g.shadows],
    samples: g.smoothing === 'preset' ? [0, 2, 4][level] : { off: 0, '2x': 2, '4x': 4, '8x': 8 }[g.smoothing],
    /** Share of the screen's own pixels, or 0 to use the preset's pixel budget. */
    resolution: g.resolution === 'preset' ? 0 : parseInt(g.resolution) / 100,
    sparks: { off: 0, few: 0.5, normal: 1, extra: 2 }[g.sparks],
  };
}
/** Pixels to draw per CSS pixel under a preset, for a picture of w by h CSS pixels. The budget keeps 4K screens smooth. */
export function pixelRatio(level: number, dpr: number, w: number, h: number): number {
  // Windows runs 4K TVs at 300%, so the cap grows with the screen's scaling. Otherwise the picture would be soft there.
  const cap = [1, 1.25, 2][level] * Math.max(1, dpr / 2), budget = [1.3e6, 2.2e6, 4.2e6][level];
  return Math.min(dpr, cap, Math.sqrt(budget / (w * h)));
}

/**
 * Watches real frame times and steps the graphics down if the machine cannot keep up:
 * first the effects, then the resolution. It never steps back up in the middle of a session,
 * so the picture does not flicker between settings.
 */
export class QualityGovernor {
  level = 2;
  /** Extra resolution scale, only reduced once the level is already at its lowest. */
  scale = 1;
  /** The screen's refresh rate. Many TVs run 4K at only 30 Hz, and that must not be mistaken for a slow computer. */
  refresh = 60;
  private slow = 0; private n = 0; private sum = 0; private settle = 1.5;
  constructor(public setting: QualitySetting) { this.apply(setting); }
  apply(s: QualitySetting): void {
    this.setting = s; this.level = s === 'auto' ? 2 : LEVEL[s]; this.scale = 1; this.slow = this.n = this.sum = 0; this.settle = 1.5;
  }
  /** Feed the time since the last frame. Returns true when the settings just changed. */
  frame(dt: number): boolean {
    if (this.setting !== 'auto' || dt <= 0 || dt > 2 || (this.level === 0 && this.scale <= 0.5)) return false;
    // Ignore the hitch that follows start-up or a change of settings.
    if (this.settle > 0) { this.settle -= dt; return false; }
    this.sum += dt; this.n++;
    if (this.sum < 1) return false;
    const avg = this.sum / this.n; this.n = 0; this.sum = 0;
    const hz = Math.min(60, Math.max(20, this.refresh || 60));
    this.slow = avg > 1.2 / hz ? this.slow + 1 : 0;
    // Three slow seconds in a row, or one hopeless one.
    if (this.slow < 3 && avg < 3 / hz) return false;
    this.slow = 0; this.settle = 1.5;
    if (this.level > 0) this.level--; else this.scale = Math.max(0.5, this.scale - 0.17);
    return true;
  }
}
