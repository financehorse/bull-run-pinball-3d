import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { Rng } from '../rng';
import { BULL, CRASH, CX, DARK, DEEP_SPOT, DISC, DOOR, EPS, FOMO, GOLDS, IPO, NEST, PIT, poolBumpers, POOL_BOX, roofBumpers, ROOF_BOX, SLOT_X, SONAR, streetBumpers, TABLE_W, TOP_LANES } from '../table/layout';
import { BLUE, GREEN, RED, GOLD } from './chart';

const DISPLAY = 'Technor';
/** Sets the font, made smaller if the widest line would not fit in the given width. */
function fitFont(g: CanvasRenderingContext2D, lines: string[], width: number, weight: string, px: number, family = DISPLAY): number {
  g.font = `${weight} ${px}px ${family}`;
  const size = px * Math.min(1, width / Math.max(...lines.map(l => g.measureText(l).width)));
  g.font = `${weight} ${size}px ${family}`; return size;
}
/** The street picture covers y from -8 to 250. */
export const FIELD_Y0 = -8, FIELD_Y1 = 250;
type Pen = { g: CanvasRenderingContext2D; S: number; X: (x: number) => number; Y: (y: number) => number; text: (s: string, x: number, y: number, cm: number, color: string, rot?: number, weight?: number) => void; letters: (s: string, at: { x: number; y: number }[], cm: number, color: string, dx: number, dy: number) => void; area: (pts: number[][], draw: () => void) => void; grid: (x0: number, x1: number, y0: number, y1: number, rgb: string, k?: number) => void; chevrons: (pts: number[][], color: string, w?: number) => void; ring: (x: number, y: number, r: number, color: string, w: number) => void };
/** A canvas measured in table centimetres, covering a rectangle of the table. */
function sheet(W: number, x0: number, x1: number, y0: number, y1: number, aniso: number): { p: Pen; done: () => CanvasTexture } {
  const S = W / (x1 - x0), H = Math.round((y1 - y0) * S), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { alpha: false })!, X = (x: number) => (x - x0) * S, Y = (y: number) => (y1 - y) * S;
  const text: Pen['text'] = (s, x, y, cm, color, rot = 0, weight = 700) => {
    g.save(); g.translate(X(x), Y(y)); g.rotate((rot * Math.PI) / 180);
    g.font = `${weight} ${cm * S}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 0.3 * S; g.strokeStyle = 'rgba(5,12,15,0.85)'; g.lineJoin = 'round'; g.strokeText(s, 0, 0);
    g.fillStyle = color; g.fillText(s, 0, 0); g.restore();
  };
  const p: Pen = {
    g, S, X, Y, text,
    letters: (s, at, cm, color, dx, dy) => s.split('').forEach((ch, i) => text(ch, at[i].x + dx, at[i].y + dy, cm, color)),
    area: (pts, draw) => { g.save(); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.closePath(); g.clip(); draw(); g.restore(); },
    grid: (a, b, c0, d, rgb, k = 1) => {
      for (let i = Math.ceil(a / 2) * 2; i <= b; i += 2) { g.fillStyle = `rgba(${rgb},${(i % 10 ? 0.07 : 0.17) * k})`; g.fillRect(X(i), Y(d), 0.085 * S, (d - c0) * S); }
      for (let i = Math.ceil(c0 / 2) * 2; i <= d; i += 2) { g.fillStyle = `rgba(${rgb},${(i % 10 ? 0.07 : 0.17) * k})`; g.fillRect(X(a), Y(i), (b - a) * S, 0.085 * S); }
    },
    chevrons: (pts, color, w = 1.3) => {
      pts.forEach(([x, y, r = 0], i) => {
        g.save(); g.translate(X(x), Y(y)); g.rotate((r * Math.PI) / 180); g.globalAlpha = 0.3 + (0.5 * i) / pts.length; g.fillStyle = color; g.beginPath();
        g.moveTo(-w * S, 0.9 * S); g.lineTo(0, -1.1 * S); g.lineTo(w * S, 0.9 * S); g.lineTo(0, -0.1 * S); g.fill(); g.restore();
      });
    },
    ring: (x, y, r, color, w) => { g.strokeStyle = color; g.lineWidth = w * S; g.beginPath(); g.arc(X(x), Y(y), r * S, 0, 7); g.stroke(); },
  };
  return { p, done: () => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; return t; } };
}
const rect = (x0: number, x1: number, y0: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const PALE = '#cfe3da', VIOLET = '#b48bff';

export function streetTexture(aniso: number): CanvasTexture {
  const { p, done } = sheet(2048, 0, TABLE_W, FIELD_Y0, FIELD_Y1, aniso), { g, S, X, Y, text } = p;
  const fill = (a: string, b: string, y0: number, y1: number) => { const q = g.createLinearGradient(0, Y(y1), 0, Y(y0)); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, Y(y1), g.canvas.width, (y1 - y0) * S); };
  const rng = new Rng(77);

  /* The Trading Floor: chart paper, with a rally printed up the middle */
  fill('#1c4b5b', '#122c36', FIELD_Y0, 120); p.grid(18, 104, FIELD_Y0, 118, '140,200,190');
  let v = 6; const line: [number, number][] = [];
  for (let i = 0; i < 31; i++) {
    const x = 21 + i * 1.95, o = v, cl = Math.max(4, o + (rng.next() - 0.33) * 10.5), up = cl >= o, hi = Math.max(o, cl), lo = Math.min(o, cl);
    g.globalAlpha = 0.4; g.fillStyle = up ? GREEN : RED;
    g.fillRect(X(x) - 0.08 * S, Y(hi + 1.4 + rng.next() * 2), 0.16 * S, (hi - lo + 3.6) * S); g.fillRect(X(x - 0.6), Y(hi), 1.2 * S, Math.max(0.25, hi - lo) * S);
    line.push([x, (hi + lo) / 2 - 5]); v = cl;
  }
  g.globalAlpha = 0.45; g.strokeStyle = GOLD; g.lineWidth = 0.17 * S; g.lineJoin = 'round'; g.beginPath(); line.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); g.globalAlpha = 1;

  /* The Ticker Drop: numbers raining down the left */
  p.area(rect(0, 20, 50, 136), () => {
    g.fillStyle = '#0b1f33'; g.fillRect(X(0), Y(136), 20 * S, 86 * S); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let c = 0; c < 9; c++) for (let r = 0, y = 134 - rng.next() * 6; y > 52; y -= 2.5, r++) { g.globalAlpha = 0.14 + 0.3 * rng.next(); g.fillStyle = rng.next() < 0.5 ? GREEN : RED; g.font = `600 ${1.7 * S}px RX100`; g.fillText(String(rng.int(10)), X(1.3 + c * 2.18), Y(y)); }
    g.globalAlpha = 1;
  });
  /* Bond Alley: brick */
  p.area(rect(80, 100, 48, 136), () => {
    g.fillStyle = '#231a3a'; g.fillRect(X(80), Y(136), 20 * S, 88 * S);
    for (let r = 0; r < 60; r++) for (let c = -1; c < 7; c++) { g.fillStyle = `rgba(150,110,220,${0.07 + rng.next() * 0.1})`; g.fillRect(X(80 + c * 3.2 + (r % 2) * 1.6) + 2, Y(136 - r * 1.5) + 2, 3.2 * S - 4, 1.5 * S - 4); }
  });
  /* Dead ground in front of both */
  for (const x of [0, 80]) { g.fillStyle = '#0a1418'; g.fillRect(X(x), Y(x ? 50 : 52), 20 * S, 60 * S); }

  /* Midtown: asphalt, avenues and crossings */
  p.area([[0, 131], [20, 131], [25, 135], [41, 119], [59, 119], [80, 131], [100, 131], [104, 131], [104, 199], [0, 199]], () => {
    fill('#24344a', '#1b2a3d', 112, 200);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(200,220,255,${rng.next() * 0.06})`; g.fillRect(rng.next() * g.canvas.width, Y(200 - rng.next() * 88), 0.16 * S, 0.16 * S); }
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 0.3 * S;
    for (const x of [27, 73]) { g.beginPath(); g.moveTo(X(x), Y(118)); g.lineTo(X(x), Y(200)); g.stroke(); }
    g.strokeStyle = 'rgba(255,190,61,0.5)'; g.lineWidth = 0.35 * S; g.setLineDash([2.4 * S, 1.8 * S]);
    for (const x of [22, 78]) { g.beginPath(); g.moveTo(X(x), Y(130)); g.lineTo(X(x), Y(200)); g.stroke(); }
    g.setLineDash([]);
    for (const y of [139, 192]) for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(230,240,245,0.13)'; g.fillRect(X(29 + i * 1.8), Y(y), 0.95 * S, 4 * S); }
    // A roundabout for the Golden Bull
    const q = g.createRadialGradient(X(BULL.x), Y(BULL.y), 2 * S, X(BULL.x), Y(BULL.y), 13 * S); q.addColorStop(0, 'rgba(255,190,61,0.5)'); q.addColorStop(1, 'rgba(255,190,61,0)'); g.fillStyle = q; g.fillRect(X(36), Y(171), 28 * S, 28 * S);
    for (const [r, c, w] of [[5.4, 'rgba(255,200,90,0.8)', 0.3], [8.4, 'rgba(255,200,90,0.35)', 0.2], [11, 'rgba(255,200,90,0.2)', 0.2]] as const) p.ring(BULL.x, BULL.y, r, c, w);
  });

  /* The Penthouse: dark marble with a gold inlay */
  p.area([[0, 215], [11, 208], [25, 213], [41, 205], [45, 198], [55, 198], [59, 205], [75, 213], [104, 199], [104, 250], [0, 250]], () => {
    const deck = g.createRadialGradient(X(PIT.x), Y(PIT.y), 4 * S, X(PIT.x), Y(PIT.y), 52 * S);
    deck.addColorStop(0, '#54334f'); deck.addColorStop(0.5, '#332a4d'); deck.addColorStop(1, '#1b1d3a'); g.fillStyle = deck; g.fillRect(0, 0, g.canvas.width, Y(196));
    g.strokeStyle = 'rgba(255,200,100,0.17)'; g.lineWidth = 0.13 * S;
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; g.beginPath(); g.moveTo(X(PIT.x) + Math.cos(a) * 8 * S, Y(PIT.y) + Math.sin(a) * 8 * S); g.lineTo(X(PIT.x) + Math.cos(a) * 80 * S, Y(PIT.y) + Math.sin(a) * 80 * S); g.stroke(); }
    for (const q of [8, 14, 21, 29, 38]) p.ring(PIT.x, PIT.y, q, 'rgba(255,200,100,0.17)', 0.13);
  });

  /* Glow behind the career portrait, which is its own mesh because it changes with rank */
  const rad = g.createRadialGradient(X(CX), Y(39), 0, X(CX), Y(39), 14 * S); rad.addColorStop(0, 'rgba(22,217,138,0.25)'); rad.addColorStop(1, 'rgba(22,217,138,0)'); g.fillStyle = rad; g.fillRect(X(36), Y(53), 28 * S, 28 * S);

  /* Words: the Trading Floor */
  text('LEVERAGE', CX, 26.3, 1.5, PALE); text('BALL SAVE', CX, 6.9, 1.2, GOLD); text('SHORT SQUEEZE', CX, 51.4, 1.4, RED);
  text('THE FED', CX, 56.7, 1.6, GOLD); text('BULL RAMP', 35.4, 51.4, 1.6, GREEN, 8); text('BEAR RAMP', 64.6, 51.4, 1.6, RED, -8);
  text('CALLS', 40.6, 61.6, 1.25, BLUE, -28); text('PUTS', 59.4, 61.6, 1.25, BLUE, 28); text('VOLUME', 27.6, 74, 1.2, GREEN, -90);
  text('TICKER LOOP', 22.7, 53.6, 1, GREEN, -90); text('EXPRESS LINE', 74.6, 54.6, 1, RED, 82);
  text('MARGIN CALL', 22, 16.5, 0.95, RED, -90); text('LIQUIDATED', 78, 16.5, 0.95, RED, 90);
  p.letters('EPS', [...EPS].reverse(), 1.9, GREEN, 5, 0); text('EARNINGS', 28.4, 47, 1.2, PALE, -90); text('BREAKOUT', 73.2, 46.6, 1.5, GREEN, 82);
  text('ELEVATOR', 43.4, 92.2, 1.15, GOLD, 32); text('SUBWAY', 56.8, 92.2, 1.15, BLUE, -32); 
  p.chevrons(Array.from({ length: 5 }, (_, i) => [22.7, 90 + i * 4.4]), GREEN); p.chevrons(Array.from({ length: 3 }, (_, i) => [77.3, 82 + i * 4.4]), RED);
  /* The side streets */
  text('TICKER DROP', 10, 131.6, 1.7, BLUE, 0, 800); text('BOND ALLEY', 90, 131.4, 1.7, VIOLET, 0, 800);
  ['DIVIDEND', 'DARK POOL', 'ORDER'].forEach((s, i) => text(s, SLOT_X[i], 64.2, i === 1 ? 0.92 : 0.98, i === 1 ? RED : BLUE));
  'CRASH'.split('').forEach((s, i) => text(s, CRASH[i][0] + (i % 2 ? 3 : -3), CRASH[i][1] + 0.6 + (i % 2 ? -1.35 : 1.35) * -1, 1.8, RED));
  /* Midtown */
  text('MIDTOWN', CX, 133.6, 2.2, PALE, 0, 800); text('CORKSCREW', 32.6, 140, 1.15, GREEN, 18); text('MOONSHOT', 68, 138, 1.15, RED, -8);
  text('CRANE YARD', 57.6, 147.6, 1.1, GOLD, -21); text('SUBWAY', 84.6, 142.4, 1.2, BLUE, -28); text('GOLDEN BULL', CX, 146.2, 1.3, GOLD);
  p.letters('FOMO', FOMO, 1.7, BLUE, 1.9, -4.6); text('REVOLVING DOOR', 10, 135.6, 1.15, GOLD);
  text('ORDER BOOK', CX, 178.6, 1.15, PALE);
  /* The Penthouse */
  p.letters('BULL', TOP_LANES.map(x => ({ x, y: 231.4 })), 1.9, GOLD, 0, 0); p.letters('GOLD', [...GOLDS].reverse(), 1.7, GOLD, 5, -1.9);
  text('SKYBRIDGE', 16.6, 212, 1.1, BLUE, -3); text('THE VAULT', 60.6, 214.6, 1.25, GOLD, 30); text('THE PENTHOUSE', CX, 207.8, 1.9, GOLD, 0, 800);

  /* The plunger lane */
  g.fillStyle = '#0d1a1f'; g.fillRect(X(100), Y(198), 4 * S, 206 * S); p.chevrons(Array.from({ length: 20 }, (_, i) => [102, 22 + i * 8.6]), GOLD, 1);
  // Volatility disc surround, and the hazard ring round the Bear Pit
  p.ring(DISC.x, DISC.y, DISC.r + 0.5, 'rgba(88,184,255,0.55)', 0.25); p.ring(DOOR.x, DOOR.y, DOOR.len + 0.9, 'rgba(255,190,61,0.6)', 0.25);
  for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#ffbe3d' : '#15100a'; g.beginPath(); const a = (i / 32) * Math.PI * 2, b = ((i + 1) / 32) * Math.PI * 2; g.arc(X(PIT.x), Y(PIT.y), (PIT.r + 0.9) * S, a, b); g.arc(X(PIT.x), Y(PIT.y), PIT.r * S, b, a, true); g.fill(); }
  for (const b of streetBumpers) p.ring(b.x, b.y, b.r + 0.9, 'rgba(255,190,61,0.55)', 0.2);
  return done();
}
/** The glass roof: a helipad on dark glass. */
export function roofTexture(aniso: number): CanvasTexture {
  const { p, done } = sheet(1024, ROOF_BOX.x0, ROOF_BOX.x1, ROOF_BOX.y0, ROOF_BOX.y1, aniso), { g, S, X, Y, text } = p;
  const bg = g.createLinearGradient(0, 0, 0, g.canvas.height); bg.addColorStop(0, '#2b4a7a'); bg.addColorStop(1, '#16283f'); g.fillStyle = bg; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.strokeStyle = 'rgba(160,215,255,0.3)'; g.lineWidth = 0.14 * S;
  for (let x = 20; x <= 80; x += 10) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), g.canvas.height); g.stroke(); }
  for (let y = 126; y <= 193; y += 10) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(g.canvas.width, Y(y)); g.stroke(); }
  p.ring(NEST.x, NEST.y, 10, 'rgba(255,190,61,0.95)', 0.55); p.ring(NEST.x, NEST.y, 8.9, 'rgba(255,255,255,0.35)', 0.16);
  g.globalAlpha = 0.5; text('H', NEST.x, NEST.y - 0.3, 13, '#ffffff', 0, 800); g.globalAlpha = 1;
  text('THE ROOFTOP', CX, 146.6, 2.1, '#dff1ff', 0, 800); text('COASTER', 66.4, 158.4, 1.2, RED, -17); text('HELIPAD', CX, 176.4, 1.2, GOLD);
  p.letters('IPO', IPO, 1.7, GREEN, 3.4, -3.4); text('MIND THE GAP', CX, 139.4, 1, RED);
  for (const b of roofBumpers) p.ring(b.x, b.y, b.r + 0.9, 'rgba(255,190,61,0.6)', 0.2);
  return done();
}
/** The Dark Pool: a flooded vault. */
export function poolTexture(aniso: number): CanvasTexture {
  const { p, done } = sheet(1024, POOL_BOX.x0, POOL_BOX.x1, POOL_BOX.y0, POOL_BOX.y1, aniso), { g, S, X, Y, text } = p, rng = new Rng(5);
  const bg = g.createRadialGradient(X(CX), Y(DEEP_SPOT.y), 3 * S, X(CX), Y(DEEP_SPOT.y), 56 * S); bg.addColorStop(0, '#2a2566'); bg.addColorStop(0.55, '#1a1746'); bg.addColorStop(1, '#0e0c2a'); g.fillStyle = bg; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  // Light rippling on the bottom
  g.lineWidth = 0.18 * S;
  for (let i = 0; i < 150; i++) { const x = 18 + rng.next() * 64, y = 6 + rng.next() * 87, r = 1.5 + rng.next() * 4, a = rng.next() * 6; g.strokeStyle = `rgba(120,150,255,${0.05 + rng.next() * 0.14})`; g.beginPath(); g.ellipse(X(x), Y(y), r * S, r * 0.55 * S, a, a, a + 1.2 + rng.next() * 2); g.stroke(); }
  for (const r of [9, 14, 20, 27]) p.ring(CX, DEEP_SPOT.y, r, 'rgba(180,139,255,0.2)', 0.16);
  p.ring(SONAR.x, SONAR.y, SONAR.len + 0.8, 'rgba(88,255,200,0.6)', 0.22);
  text('THE DARK POOL', CX, 36.6, 2.2, VIOLET, 0, 800); text('ESCAPE HATCH', 34.2, 50.4, 1.15, GREEN, 11); text('THE ABYSS', CX, 77.4, 1.2, VIOLET); text('SONAR', SONAR.x, SONAR.y - 7, 1.1, '#7fffd0');
  DARK.forEach((t, i) => text('DARK'[i], t.x + t.nx * 5.4, t.y, 1.9, BLUE));
  text('NO LIFEGUARD ON DUTY', CX, 28.6, 0.95, PALE);
  for (const b of poolBumpers) p.ring(b.x, b.y, b.r + 0.9, 'rgba(180,139,255,0.6)', 0.2);
  return done();
}
/** Lit office windows, for everything in the skyline. */
export function windowTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, rng = new Rng(9);
  g.fillStyle = '#05080c'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const r = rng.next(); if (r < 0.52) continue; g.globalAlpha = 0.25 + rng.next() * 0.75; g.fillStyle = r < 0.8 ? '#ffd38a' : r < 0.93 ? '#a9d8ff' : '#ffffff'; g.fillRect(x * 16 + 3, y * 16 + 3, 9, 10); }
  g.globalAlpha = 1;
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
/** The tape that runs round the building. */
export function tapeTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 96; const g = c.getContext('2d')!;
  g.fillStyle = '#050b0e'; g.fillRect(0, 0, 4096, 96); g.font = '700 66px RX100'; g.textBaseline = 'middle';
  let x = 20;
  for (const [s, col] of [['BALL +4.20%', GREEN], ['TILT -6.66%', RED], ['HODL +2.10%', GREEN], ['BULL RUN 3D', GOLD], ['REKT -99.1%', RED], ['MOON +420%', GREEN], ['DRNE -0.31%', RED], ['YOLO +69.4%', GREEN], ['WHALE ALERT', BLUE], ['RAMP +8.8%', GREEN]] as const) { g.fillStyle = col; g.fillText(s, x, 52); x += g.measureText(s).width + 46; if (x > 3700) break; }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.repeat.x = x / 4096; t.anisotropy = 8; t.userData = { share: x / 4096 }; return t;
}

/** The hatch over the Bear Pit, with scratches from below. */
export function hatchTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#2a2028'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#120c12'; g.lineWidth = 10; g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
  g.lineWidth = 7; g.lineCap = 'round';
  for (const [x, y] of [[110, 120], [350, 350]]) for (let i = 0; i < 4; i++) { g.strokeStyle = '#0b070b'; g.beginPath(); g.moveTo(x + i * 24, y); g.lineTo(x - 30 + i * 24, y + 86); g.stroke(); }
  g.fillStyle = RED; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 92px ${DISPLAY}`; g.fillText('BEAR PIT', 256, 246);
  g.fillStyle = '#e9d9c0'; g.font = `700 44px ${DISPLAY}`; g.fillText('DO NOT FEED', 256, 316);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Spiral for the volatility disc. */
export function discTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#0c2233'; g.fillRect(0, 0, 512, 512); g.translate(256, 256);
  for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#58b8ff' : '#e8f4ff'; g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(150, 10, 175, 180); g.quadraticCurveTo(110, 70, 0, 0); g.fill(); }
  g.fillStyle = '#0c2233'; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.fillStyle = '#e8f4ff'; g.font = `800 60px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VIX', 0, 4);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export function capTexture(label: string, color: string): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c1a1f'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = color; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill();
  g.fillStyle = '#0a171b'; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; fitFont(g, [label], 196, '800', 122); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, 128, 134);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function labelTexture(lines: string[], w: number, h: number, color: string, bg: string, px: number, weight = '700', family = DISPLAY): CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = color; px = fitFont(g, lines, w * 0.93, weight, px, family); g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * px * 1.08));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
