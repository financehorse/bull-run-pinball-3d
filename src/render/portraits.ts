/** The face in the middle of the career ring: the same person at every rank, from hopeless intern to Wall Street Legend. */
type Hair = 'mop' | 'messy' | 'parted' | 'swept' | 'slick';
type Outfit = 'intern' | 'shirt' | 'vest' | 'suit' | 'braces' | 'raincoat' | 'turtleneck';
type Extra = 'glasses' | 'sweat' | 'bags' | 'coffee' | 'stubble' | 'headset' | 'cigar' | 'shades' | 'pinstripe' | 'square' | 'card' | 'headphones' | 'blood' | 'axe' | 'sheet' | 'phones' | 'trophy' | 'golf' | 'megaphone' | 'bills' | 'crown' | 'planets' | 'grey';
interface Look {
  /** Jaw and shoulder half-widths. Confidence is mostly shoulders. */
  jaw: number; shoulders: number;
  /** Brow slope: negative is worried, positive is menacing. */
  brow: number;
  /** How far the eyes are open. */
  eye: number;
  mouth: 'wobble' | 'flat' | 'smirk' | 'grin';
  hair: Hair; outfit: Outfit; cloth: string; tie: string; back: string; extras: Extra[];
}
const TEAL = '#1f6f6a', AMBER = '#8a6420', CRIMSON = '#8c1c2e';

/** One look per entry in RANKS. */
export const LOOKS: Look[] = [
  /* Intern             */ { jaw: 0.2, shoulders: 0.5, brow: -0.1, eye: 0.1, mouth: 'wobble', hair: 'mop', outfit: 'intern', cloth: '#dfe9ee', tie: '#d8505f', back: TEAL, extras: ['glasses', 'sweat'] },
  /* Analyst            */ { jaw: 0.21, shoulders: 0.56, brow: -0.06, eye: 0.05, mouth: 'flat', hair: 'messy', outfit: 'shirt', cloth: '#a9cbe6', tie: '#3c6fa8', back: TEAL, extras: ['bags', 'coffee'] },
  /* Senior Analyst     */ { jaw: 0.22, shoulders: 0.59, brow: -0.045, eye: 0.06, mouth: 'flat', hair: 'messy', outfit: 'shirt', cloth: '#b9d9c4', tie: '#7a4fa0', back: TEAL, extras: ['glasses', 'sheet'] },
  /* Associate          */ { jaw: 0.23, shoulders: 0.62, brow: -0.03, eye: 0.075, mouth: 'flat', hair: 'parted', outfit: 'shirt', cloth: '#dfe9ee', tie: '#16a36c', back: TEAL, extras: ['glasses'] },
  /* Senior Associate   */ { jaw: 0.25, shoulders: 0.68, brow: -0.02, eye: 0.065, mouth: 'smirk', hair: 'parted', outfit: 'vest', cloth: '#46586a', tie: '', back: TEAL, extras: ['stubble'] },
  /* Vice President     */ { jaw: 0.27, shoulders: 0.74, brow: -0.01, eye: 0.06, mouth: 'smirk', hair: 'swept', outfit: 'suit', cloth: '#3f5f94', tie: '#16a36c', back: TEAL, extras: ['headset'] },
  /* Senior VP          */ { jaw: 0.275, shoulders: 0.77, brow: 0, eye: 0.06, mouth: 'grin', hair: 'swept', outfit: 'suit', cloth: '#35506e', tie: '#e0713a', back: TEAL, extras: ['phones'] },
  /* Director           */ { jaw: 0.28, shoulders: 0.8, brow: 0.01, eye: 0.055, mouth: 'flat', hair: 'swept', outfit: 'suit', cloth: '#59616b', tie: '#d9a02e', back: AMBER, extras: ['square'] },
  /* Executive Director */ { jaw: 0.285, shoulders: 0.82, brow: 0.015, eye: 0.055, mouth: 'smirk', hair: 'swept', outfit: 'suit', cloth: '#3d4d42', tie: '#d9a02e', back: AMBER, extras: ['trophy'] },
  /* Managing Director  */ { jaw: 0.29, shoulders: 0.84, brow: 0.02, eye: 0.05, mouth: 'smirk', hair: 'slick', outfit: 'braces', cloth: '#7fb0de', tie: '#d9a02e', back: AMBER, extras: [] },
  /* Partner            */ { jaw: 0.3, shoulders: 0.88, brow: 0.04, eye: 0.05, mouth: 'smirk', hair: 'slick', outfit: 'suit', cloth: '#2c3f63', tie: '#c4303f', back: AMBER, extras: ['pinstripe', 'cigar'] },
  /* Senior Partner     */ { jaw: 0.3, shoulders: 0.92, brow: 0.05, eye: 0.05, mouth: 'flat', hair: 'slick', outfit: 'suit', cloth: '#23262e', tie: '#d9a02e', back: AMBER, extras: ['shades', 'square'] },
  /* Fund Manager       */ { jaw: 0.3, shoulders: 0.94, brow: 0.06, eye: 0.05, mouth: 'grin', hair: 'slick', outfit: 'suit', cloth: '#4a2a5c', tie: '#d9a02e', back: AMBER, extras: ['shades', 'pinstripe', 'cigar'] },
  /* Hedge Fund Titan   */ { jaw: 0.3, shoulders: 0.94, brow: 0.05, eye: 0.05, mouth: 'grin', hair: 'slick', outfit: 'vest', cloth: '#1f2c3a', tie: '', back: AMBER, extras: ['shades', 'golf'] },
  /* Market Maker       */ { jaw: 0.3, shoulders: 0.94, brow: 0.08, eye: 0.045, mouth: 'smirk', hair: 'slick', outfit: 'suit', cloth: '#1d2230', tie: '#c4303f', back: CRIMSON, extras: ['pinstripe', 'card'] },
  /* Activist Investor  */ { jaw: 0.3, shoulders: 0.94, brow: 0.12, eye: 0.06, mouth: 'grin', hair: 'slick', outfit: 'braces', cloth: '#e8eef0', tie: '#c4303f', back: CRIMSON, extras: ['megaphone'] },
  /* Chief Executive    */ { jaw: 0.3, shoulders: 0.92, brow: 0.05, eye: 0.055, mouth: 'smirk', hair: 'swept', outfit: 'turtleneck', cloth: '#17191e', tie: '', back: CRIMSON, extras: ['glasses', 'headset'] },
  /* Chairman           */ { jaw: 0.3, shoulders: 0.94, brow: 0.1, eye: 0.05, mouth: 'grin', hair: 'slick', outfit: 'suit', cloth: '#1d2230', tie: '#c4303f', back: CRIMSON, extras: ['pinstripe', 'headphones'] },
  /* Central Banker     */ { jaw: 0.29, shoulders: 0.9, brow: 0.02, eye: 0.05, mouth: 'flat', hair: 'parted', outfit: 'suit', cloth: '#3a3f48', tie: '#16a36c', back: CRIMSON, extras: ['grey', 'glasses', 'bills'] },
  /* Master of Universe */ { jaw: 0.3, shoulders: 0.94, brow: 0.1, eye: 0.055, mouth: 'grin', hair: 'slick', outfit: 'suit', cloth: '#3b1f5e', tie: '#ffbe3d', back: '#1d1440', extras: ['planets', 'crown', 'square'] },
  /* Wall Street Legend */ { jaw: 0.3, shoulders: 0.94, brow: 0.12, eye: 0.06, mouth: 'grin', hair: 'slick', outfit: 'raincoat', cloth: '#1d2230', tie: '#c4303f', back: CRIMSON, extras: ['axe', 'blood'] },
];

const SKIN = '#f0d3ae', SHADE = '#d3a97f', INK = '#1a1518', HAIR = '#46301f', SHIRT = '#f3f7f8';

/** Draws one rank's portrait in a badge around the origin. The badge reaches 1 unit out; y points down. */
export function portrait(g: CanvasRenderingContext2D, rank: number): void {
  const k = LOOKS[Math.max(0, Math.min(LOOKS.length - 1, rank))], has = (e: Extra) => k.extras.includes(e);
  const poly = (pts: number[][], fill: string) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fillStyle = fill; g.fill(); };
  const both = (pts: number[][], fill: string) => { for (const s of [1, -1]) poly(pts.map(([x, y]) => [x * s, y]), fill); };
  const dot = (x: number, y: number, r: number, fill: string) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); };
  const stroke = (pts: number[][], w: number, color: string) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.strokeStyle = color; g.lineWidth = w; g.stroke(); };
  g.save(); g.lineCap = g.lineJoin = 'round';

  // Badge
  dot(0, 0, 1, '#0b1a20'); dot(0, 0, 0.95, k.back);
  g.save(); g.beginPath(); g.arc(0, 0, 0.95, 0, 7); g.clip();
  g.globalAlpha = 0.16; poly([[-1, 1], [-1, -0.1], [1, -1], [1, 1]], '#ffffff'); g.globalAlpha = 1;

  if (has('planets')) {
    for (const [x, y, r] of [[-0.6, -0.5, 0.02], [0.5, -0.7, 0.025], [0.75, -0.2, 0.018], [-0.8, 0, 0.022], [-0.35, -0.85, 0.018], [0.8, 0.2, 0.02]]) dot(x, y, r, '#ffffff');
    dot(-0.66, -0.3, 0.15, '#ff8a3d'); g.beginPath(); g.ellipse(-0.66, -0.3, 0.26, 0.07, -0.35, 0, 7); g.strokeStyle = '#ffd98a'; g.lineWidth = 0.035; g.stroke(); dot(0.68, -0.46, 0.11, '#58b8ff'); dot(0.65, -0.49, 0.04, '#bfe4ff');
  }
  if (has('bills')) for (const [x, y, a] of [[-0.68, -0.4, 0.4], [0.66, -0.55, -0.5], [-0.42, -0.78, -0.2], [0.78, -0.02, 0.3], [-0.8, 0.12, -0.4]]) { g.save(); g.translate(x, y); g.rotate(a); poly([[-0.16, -0.08], [0.16, -0.08], [0.16, 0.08], [-0.16, 0.08]], '#7fdc9f'); dot(0, 0, 0.045, '#1b7a45'); g.restore(); }
  if (has('golf')) { stroke([[-0.78, 1], [-0.62, -0.42]], 0.045, '#c9d3d8'); poly([[-0.7, -0.4], [-0.6, -0.4], [-0.42, -0.56], [-0.5, -0.66], [-0.66, -0.54]], '#e4ecef'); }
  if (has('axe')) {
    stroke([[0.7, 1], [0.66, -0.5]], 0.09, '#a8713c');
    poly([[0.58, -0.66], [0.74, -0.66], [0.75, -0.34], [0.59, -0.34]], '#8d9aa3');
    poly([[0.6, -0.6], [0.38, -0.76], [0.34, -0.5], [0.38, -0.24], [0.6, -0.4]], '#e4ecef');
    poly([[0.38, -0.76], [0.34, -0.5], [0.38, -0.24], [0.44, -0.29], [0.42, -0.5], [0.44, -0.71]], '#d21f36');
  }

  // Body
  const S = k.shoulders, top = 0.52 + (0.94 - S) * 0.2, coat = k.outfit === 'suit' || k.outfit === 'raincoat';
  const torso = [[0, top - 0.08], [0.2, top - 0.08], [S * 0.8, top + 0.08], [S, top + 0.26], [S + 0.03, 1.1], [0, 1.1]];
  both(torso, k.cloth);
  g.save(); g.globalAlpha = 0.17; poly(torso, '#000'); g.restore();
  if (has('pinstripe')) for (const s of [1, -1]) for (let x = 0.36; x < S; x += 0.13) stroke([[x * s, top + 0.05 + (x - 0.2) * 0.32], [x * s, 1.1]], 0.014, 'rgba(255,255,255,0.4)');
  if (coat) {
    both([[0, 1.1], [0, top - 0.1], [0.19, top - 0.1]], SHIRT);
    both([[0.17, top - 0.12], [0.36, top + 0.1], [0.27, top + 0.2], [0.31, top + 0.25], [0, 1.12]], 'rgba(255,255,255,0.13)');
  }
  if (k.outfit === 'vest') {
    // The fleece: no tie, collar open, sleeves showing
    both([[S * 0.7, top + 0.04], [S, top + 0.26], [S + 0.03, 1.1], [S * 0.78, 1.1]], '#a9cbe6');
    both([[0, 0.78], [0, top - 0.08], [0.19, top - 0.1]], '#a9cbe6'); stroke([[0, 0.78], [0, 1.1]], 0.03, '#cfd8de'); poly([[0.22, 0.76], [0.42, 0.76], [0.42, 0.84], [0.22, 0.84]], '#16d98a');
  }
  if (k.outfit === 'braces') both([[0.26, top - 0.04], [0.37, top], [0.34, 1.1], [0.23, 1.1]], '#c4303f');
  if (k.outfit === 'turtleneck') { poly([[-0.2, top - 0.16], [0.2, top - 0.16], [0.23, top + 0.06], [-0.23, top + 0.06]], '#22252c'); }
  // Neck. The intern's is far too thin for the collar
  const neck = k.outfit === 'intern' ? 0.09 : 0.1 + (S - 0.5) * 0.16;
  poly([[-neck, 0.2], [neck, 0.2], [neck, top], [0, top + 0.1], [-neck, top]], SHADE);
  if (k.tie) {
    const slack = k.outfit === 'intern' || has('bags') ? 0.07 : 0, lean = has('bags') ? 0.08 : 0;
    poly([[-0.06, top + slack], [0.06, top + slack], [0.045, top + 0.11 + slack], [-0.045, top + 0.11 + slack]], k.tie);
    poly([[-0.04, top + 0.11 + slack], [0.04, top + 0.11 + slack], [0.09 + lean, 1.1], [-0.09 + lean, 1.1]], k.tie);
  }
  if (k.outfit === 'turtleneck') poly([[-0.17, top - 0.14], [0.17, top - 0.14], [0.2, top + 0.1], [-0.2, top + 0.1]], '#2b2f38');
  else both([[0.02, top + 0.08], [neck, top - 0.13], [neck + 0.09, top - 0.06], [0.15, top + 0.13]], k.outfit === 'vest' ? '#c5def0' : SHIRT);
  if (k.outfit === 'intern') { both([[0.17, top - 0.02], [0.21, top - 0.02], [0.27, 0.84], [0.23, 0.84]], '#16d98a'); poly([[0.13, 0.76], [0.37, 0.76], [0.37, 0.98], [0.13, 0.98]], '#ffbe3d'); poly([[0.18, 0.81], [0.32, 0.81], [0.32, 0.86], [0.18, 0.86]], INK); }
  if (has('square')) poly([[0.37, 0.79], [0.4, 0.67], [0.46, 0.74], [0.52, 0.66], [0.55, 0.79]], '#ffbe3d');

  // Head
  const J = k.jaw, W = 0.3 + (J - 0.2) * 0.35, chin = 0.32 + (J - 0.2) * 0.5;
  both([[W - 0.03, -0.2], [W + 0.07, -0.21], [W + 0.05, 0], [W - 0.03, 0.03]], SHADE);
  const face = [[0, -0.62], [W * 0.85, -0.55], [W, -0.2], [W - 0.02, 0.05], [J, 0.2], [J * 0.5, chin], [0, chin]];
  both(face, SKIN);
  g.globalAlpha = 0.55; poly([[W * 0.6, -0.6], [W, -0.2], [W - 0.02, 0.05], [J, 0.2], [J * 0.5, chin], [0.06, chin], [W * 0.72, 0.02]], SHADE); g.globalAlpha = 1;
  if (has('stubble')) { g.globalAlpha = 0.28; both([[0, 0.1], [W - 0.03, 0], [J, 0.2], [J * 0.5, chin], [0, chin]], '#4a3a36'); g.globalAlpha = 1; }

  // Hair
  const H = W + 0.03;
  if (k.hair === 'mop') {
    poly([[-H - 0.04, -0.12], [-H - 0.07, -0.5], [-0.22, -0.76], [0.02, -0.78], [0.06, -0.95], [0.12, -0.78], [0.26, -0.73], [H + 0.07, -0.48], [H + 0.04, -0.12], [W - 0.05, -0.34], [0.14, -0.31], [0.08, -0.38], [-0.04, -0.3], [-0.12, -0.37], [-W + 0.05, -0.32]], '#8a5a30');
  } else if (k.hair === 'messy') {
    poly([[-H, -0.14], [-H - 0.05, -0.48], [-H - 0.1, -0.66], [-0.24, -0.68], [-0.22, -0.86], [-0.06, -0.75], [0.06, -0.9], [0.13, -0.74], [0.32, -0.8], [0.3, -0.63], [H + 0.08, -0.54], [H, -0.14], [W - 0.04, -0.4], [0.1, -0.44], [0.02, -0.36], [-0.12, -0.46], [-W + 0.04, -0.38]], '#6f4826');
  } else if (k.hair === 'parted') {
    poly([[-H, -0.14], [-H - 0.01, -0.5], [-0.2, -0.73], [0.18, -0.75], [H, -0.55], [H, -0.14], [W - 0.04, -0.38], [0.02, -0.43], [-0.15, -0.58], [-W + 0.04, -0.38]], has('grey') ? '#b9bec4' : '#5c3d22');
  } else if (k.hair === 'swept') {
    poly([[-H, -0.14], [-H - 0.01, -0.52], [-0.24, -0.76], [0.1, -0.85], [0.3, -0.76], [H + 0.01, -0.52], [H, -0.14], [W - 0.04, -0.4], [0.2, -0.54], [-0.14, -0.52], [-W + 0.04, -0.4]], '#523620');
  } else {
    // Slicked straight back, with a widow's peak and a wet shine
    both([[0, -0.44], [0.12, -0.55], [W - 0.05, -0.42], [W - 0.01, -0.14], [H + 0.01, -0.16], [H + 0.02, -0.52], [0.24, -0.77], [0, -0.82]], HAIR);
    for (const x of [-0.17, -0.06, 0.06, 0.17]) stroke([[x * 1.15, -0.58], [x * 0.95, -0.74]], 0.018, '#98755a');
  }

  // Eyes, brows, nose, mouth
  const ey = -0.14, e = k.eye;
  if (has('bags')) both([[0.06, ey + 0.05], [0.24, ey + 0.05], [0.2, ey + 0.13], [0.1, ey + 0.13]], '#a5798c');
  if (!has('shades')) {
    for (const s of [1, -1]) {
      g.beginPath(); g.ellipse(s * 0.15, ey, 0.08, e, 0, 0, 7); g.fillStyle = '#ffffff'; g.fill();
      dot(s * 0.15 + (k.mouth === 'wobble' ? 0.025 : 0), ey, Math.min(0.04, e * 0.8), INK);
    }
  } else {
    both([[0, ey - 0.08], [W + 0.02, ey - 0.09], [W, ey], [0.23, ey + 0.09], [0.08, ey + 0.08], [0.04, ey - 0.02], [0, ey - 0.02]], '#0d0f14');
    both([[0.08, ey - 0.05], [0.15, ey - 0.05], [0.1, ey + 0.03]], '#16d98a');
  }
  both([[0.05, ey - 0.13 + k.brow], [0.26, ey - 0.15 - k.brow * 0.5], [0.27, ey - 0.1 - k.brow * 0.5], [0.05, ey - 0.06 + k.brow]], HAIR);
  if (has('glasses')) {
    const r = k.outfit === 'intern' ? 0.145 : 0.115; for (const s of [1, -1]) { g.beginPath(); g.arc(s * 0.155, ey, r, 0, 7); g.strokeStyle = INK; g.lineWidth = 0.034; g.stroke(); }
    stroke([[-0.02, ey], [0.02, ey]], 0.034, INK);
  }
  poly([[0, -0.08], [0.06, 0.06], [0, 0.07]], '#b98a62');
  const my = 0.17;
  if (k.mouth === 'wobble') stroke([[-0.1, my + 0.01], [-0.05, my - 0.015], [0, my + 0.015], [0.05, my - 0.015], [0.1, my + 0.01]], 0.028, '#7c3a35');
  else if (k.mouth === 'flat') stroke([[-0.09, my], [0.09, my]], 0.032, '#7c3a35');
  else if (k.mouth === 'smirk') stroke([[-0.09, my + 0.015], [0.04, my + 0.015], [0.13, my - 0.045]], 0.034, '#7c3a35');
  else { poly([[-0.17, my - 0.06], [0.17, my - 0.06], [0.11, my + 0.07], [-0.11, my + 0.07]], '#6a1f24'); poly([[-0.14, my - 0.045], [0.14, my - 0.045], [0.1, my + 0.03], [-0.1, my + 0.03]], '#ffffff'); }

  // Props
  if (has('sweat')) { poly([[0.4, -0.5], [0.45, -0.37], [0.35, -0.37]], '#7fd4ff'); dot(0.4, -0.35, 0.052, '#7fd4ff'); }
  if (has('coffee')) { poly([[-0.72, 0.42], [-0.4, 0.42], [-0.45, 0.86], [-0.67, 0.86]], SHIRT); poly([[-0.75, 0.36], [-0.37, 0.36], [-0.38, 0.45], [-0.74, 0.45]], '#5b3a22'); poly([[-0.705, 0.55], [-0.415, 0.55], [-0.435, 0.72], [-0.685, 0.72]], '#16a36c'); }
  if (has('headset')) { dot(W + 0.03, -0.09, 0.075, INK); stroke([[W + 0.03, -0.06], [W, 0.16], [0.17, 0.22]], 0.03, INK); dot(0.16, 0.22, 0.036, '#16d98a'); }
  if (has('cigar')) { stroke([[0.1, my], [0.36, my + 0.07]], 0.07, '#7a4a28'); stroke([[0.37, my + 0.073], [0.39, my + 0.078]], 0.072, '#ff7a33'); g.globalAlpha = 0.6; stroke([[0.45, 0.13], [0.52, 0], [0.46, -0.12], [0.54, -0.27]], 0.04, '#ffffff'); g.globalAlpha = 1; }
  if (has('card')) {
    g.save(); g.translate(-0.42, 0.56); g.rotate(-0.16);
    poly([[-0.26, -0.15], [0.26, -0.15], [0.26, 0.17], [-0.26, 0.17]], '#fbf6e6'); stroke([[-0.12, -0.02], [0.12, -0.02]], 0.035, INK); stroke([[-0.17, 0.07], [0.17, 0.07]], 0.018, '#8d8573');
    for (const y of [0.05, 0.14]) stroke([[-0.3, y], [-0.21, y]], 0.075, SHADE); g.restore();
  }
  if (has('sheet')) { g.save(); g.translate(-0.5, 0.66); g.rotate(-0.12); poly([[-0.24, -0.28], [0.24, -0.28], [0.24, 0.3], [-0.24, 0.3]], '#fbfdfc'); for (let i = 0; i < 4; i++) { stroke([[-0.17, -0.18 + i * 0.12], [0.02, -0.18 + i * 0.12]], 0.03, '#9fb1ad'); stroke([[0.08, -0.18 + i * 0.12], [0.18, -0.18 + i * 0.12]], 0.03, i % 2 ? '#d8505f' : '#16a36c'); } g.restore(); }
  if (has('phones')) for (const s of [1, -1]) { g.save(); g.translate(s * (W + 0.1), -0.06); g.rotate(s * 0.14); poly([[-0.06, -0.19], [0.06, -0.19], [0.06, 0.2], [-0.06, 0.2]], INK); poly([[-0.045, -0.15], [0.045, -0.15], [0.045, 0.14], [-0.045, 0.14]], s > 0 ? '#58b8ff' : '#16d98a'); g.restore(); poly([[s * (W + 0.02), 0.02], [s * (W + 0.24), 0.02], [s * (W + 0.22), 0.2], [s * (W + 0.04), 0.22]], SHADE); }
  if (has('trophy')) { poly([[-0.72, 0.34], [-0.36, 0.34], [-0.42, 0.62], [-0.5, 0.68], [-0.5, 0.8], [-0.4, 0.88], [-0.68, 0.88], [-0.58, 0.8], [-0.58, 0.68], [-0.66, 0.62]], '#ffbe3d'); stroke([[-0.72, 0.4], [-0.81, 0.46], [-0.68, 0.56]], 0.035, '#ffbe3d'); stroke([[-0.36, 0.4], [-0.27, 0.46], [-0.4, 0.56]], 0.035, '#ffbe3d'); }
  if (has('megaphone')) { poly([[0.18, 0.12], [0.18, 0.28], [0.62, 0.48], [0.7, -0.08]], '#ff4c60'); poly([[0.62, 0.5], [0.7, 0.5], [0.78, -0.1], [0.7, -0.1]], '#fff2f0'); for (const a of [0, 1, 2]) stroke([[0.82 + a * 0.02, 0.04 + a * 0.15], [0.92, 0 + a * 0.2]], 0.035, '#ffbe3d'); }
  if (has('crown')) { poly([[-0.3, -0.7], [-0.36, -0.97], [-0.17, -0.83], [0, -1.02], [0.17, -0.83], [0.36, -0.97], [0.3, -0.7]], '#ffbe3d'); for (const x of [-0.17, 0, 0.17]) dot(x, -0.77, 0.03, '#ff4c60'); }
  if (has('headphones')) {
    g.beginPath(); g.ellipse(0, -0.16, W + 0.08, 0.7, 0, Math.PI, Math.PI * 2); g.strokeStyle = '#c9d3d8'; g.lineWidth = 0.05; g.stroke();
    for (const s of [1, -1]) { g.beginPath(); g.ellipse(s * (W + 0.07), -0.12, 0.09, 0.15, 0, 0, 7); g.fillStyle = '#ff8a2b'; g.fill(); }
  }
  if (k.outfit === 'raincoat') {
    // Clear plastic over the suit
    g.globalAlpha = 0.36; both([[0.16, top - 0.14], [S * 0.8, top + 0.04], [S + 0.03, top + 0.25], [S + 0.06, 1.1], [0.14, 1.1], [0.3, top + 0.16]], '#d9f1fa'); g.globalAlpha = 0.85;
    for (const s of [1, -1]) { stroke([[s * 0.17, top - 0.12], [s * 0.3, top + 0.16], [s * 0.15, 1.1]], 0.025, '#eefaff'); stroke([[s * 0.55, top + 0.13], [s * 0.62, 0.9]], 0.025, '#eefaff'); }
    g.globalAlpha = 1;
  }
  if (has('blood')) {
    for (const [x, y, r] of [[-0.23, 0.02, 0.05], [-0.16, 0.08, 0.026], [-0.27, -0.08, 0.026], [-0.24, 0.13, 0.03], [-0.11, -0.33, 0.026], [-0.47, 0.72, 0.065], [-0.36, 0.82, 0.035], [-0.58, 0.84, 0.035], [0.4, 0.78, 0.04]]) dot(x, y, r, '#d21f36');
    poly([[-0.265, 0.02], [-0.195, 0.02], [-0.23, 0.14]], '#d21f36');
  }
  g.restore();
  g.beginPath(); g.arc(0, 0, 0.96, 0, 7); g.lineWidth = 0.05; g.strokeStyle = k.back === TEAL ? '#16d98a' : k.back === AMBER ? '#ffbe3d' : '#ff3f55'; g.stroke();
  g.restore();
}
