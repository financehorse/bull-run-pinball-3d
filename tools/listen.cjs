// Renders the game's own sound code to a WAV, playing out a made-up ball: node tools/listen.cjs out.wav
const { chromium } = require('playwright'); const { build } = require('esbuild'); const fs = require('fs');
/** Each line: from this second on, what the game is doing. */
const SCRIPT = [
  [0, 'waiting on the plunger', { phase: 'ready' }], [6, 'quiet ball', {}], [14, 'a few shots', { energy: 0.8 }], [23, 'combo', { combo: 3, energy: 1 }],
  [32, 'multiball', { multiball: true }], [47, 'bear market', { market: 'bear', energy: 0.8 }], [57, 'boss', { boss: 0 }], [66, 'boss enraged', { boss: 1 }], [74, 'boss nearly beaten', { boss: 2 }], [83, 'boss beaten, bull market', { market: 'bull', energy: 1 }], [94, 'Dark Pool', { floor: 2, energy: 0.8 }], [104, 'Rooftop', { floor: 1, energy: 0.8 }],
];
const FX = [[6.2, 'bell'], [8, 'bumper', 0], [8.3, 'bumper', 1], [8.55, 'bumper', 2], [11, 'lane'], [14.1, 'shot'], [17, 'target', 2], [19, 'candle', 0], [20, 'candle', 1], [21, 'candle', 2],
  [23, 'shot'], [23, 'combo', 0], [25, 'shot'], [25, 'combo', 1], [27, 'shot'], [27, 'combo', 2], [32, 'jackpot'], [32, 'kaching'], [37, 'jackpot'], [37, 'kaching'], [42, 'jackpot'], [42, 'kaching'],
  [47, 'bear'], [52, 'shot'], [57, 'roar'], [62, 'bossHit'], [64, 'bossCrit'], [69, 'parry'], [71, 'bossCrit'], [77, 'bossCrit'], [79, 'bossCrit'], [83, 'fallen'], [84.5, 'bull'], [88, 'promotion'],
  [94, 'tunnel'], [96, 'whale'], [98, 'splash'], [100, 'gong'], [104, 'chopper'], [106, 'zoom'], [108, 'gust'], [110, 'secret'], [112, 'snort']];
(async () => {
  const js = (await build({ stdin: { contents: "export { Sound } from './src/audio/synth'; export { sceneFor } from './src/audio/music';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', globalName: 'A' })).outputFiles[0].text;
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.error(e)); p.on('console', m => console.log(m.text())); await p.addScriptTag({ content: js });
  const r = await p.evaluate(async ({ SCRIPT, FX, END }) => {
    const sr = 44100, ctx = new OfflineAudioContext(2, END * sr, sr); Object.defineProperty(ctx, 'state', { value: 'running' });
    window.setInterval = () => 0;
    const s = new A.Sound(); await s.init(() => ctx); const log = [], fx = [...FX]; let was = '';
    const tick = t => {
      const o = SCRIPT.filter(l => l[0] <= t).pop()[2];
      s.follow(A.sceneFor({ phase: o.phase || 'play', tilted: false, multiball: !!o.multiball, expiry: 0, combo: o.combo || 0, market: { state: o.market || 'normal' }, boss: { active: o.boss !== undefined, state: 'fight', phase: o.boss || 0 } }, o.energy || 0, false, o.floor || 0));
      while (fx.length && fx[0][0] <= t) { const f = fx.shift(); s.play(f[1], 0.8, 1, f[2] || 0); }
      s.pump(); const k = s.heard.section + ' ' + s.heard.level; if (k !== was) log.push([+t.toFixed(2), was = k]);
    };
    for (let t = 0.02; t < END - 0.1; t += 0.02) void ctx.suspend(t).then(() => { tick(t); void ctx.resume(); });
    const out = await ctx.startRendering(), L = out.getChannelData(0), R = out.getChannelData(1), pcm = new Int16Array(L.length * 2); let peak = 0; const rms = [];
    for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
    for (const [i, l] of SCRIPT.entries()) { const a = l[0] * sr, z = (SCRIPT[i + 1]?.[0] ?? END) * sr; let q = 0; for (let j = a; j < z; j++) q += L[j] * L[j]; rms.push([l[1], +(10 * Math.log10(q / (z - a))).toFixed(1)]); }
    const u = new Uint8Array(pcm.buffer); let bin = ''; for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
    return { wav: btoa(bin), log, peak, rms, heard: s.heard };
  }, { SCRIPT, FX, END: 114 });
  const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  fs.writeFileSync(process.argv[2] || 'listen.wav', Buffer.concat([h, d]));
  console.log('peak', r.peak.toFixed(2), r.heard); console.table(r.rms); console.log(r.log.map(l => l.join('s  ')).join('\n')); await b.close();
})();
