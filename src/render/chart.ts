import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';
import type { Market } from '../rules/market';
import { MAX_CANDLES } from '../rules/market';

export const GREEN = '#16d98a', RED = '#ff3f55', GOLD = '#ffbe3d', BLUE = '#58b8ff';
const W = 1536, H = 416;

/** The live candlestick board behind the table. Redrawn only when the price moves. */
export class ChartBoard {
  canvas = document.createElement('canvas');
  texture: CanvasTexture;
  private g: CanvasRenderingContext2D;
  private seen = -1; private last = 0; private lo = 80; private hi = 120;
  constructor() {
    this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d', { alpha: false })!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = LinearFilter;
  }
  update(m: Market, now: number): void {
    if (m.version === this.seen || now - this.last < 0.07) return;
    this.seen = m.version; this.last = now;
    this.draw(m);
    this.texture.needsUpdate = true;
  }
  private draw(m: Market): void {
    const g = this.g, L = 26, R = W - 150, T = 92, B = H - 22;
    let lo = Infinity, hi = -Infinity;
    for (const k of m.candles) { lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); }
    const pad = Math.max(1, (hi - lo) * 0.1);
    // Ease the scale so the chart glides instead of jumping.
    this.lo += (lo - pad - this.lo) * 0.2; this.hi += (hi + pad - this.hi) * 0.2;
    const Y = (p: number) => Math.max(T, Math.min(B, B - ((p - this.lo) / (this.hi - this.lo)) * (B - T)));
    const mood = m.state === 'bull' ? '#04231a' : m.state === 'bear' ? '#2a070d' : '#060d10';
    g.fillStyle = mood; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(150,190,180,0.13)'; g.lineWidth = 2;
    g.font = '600 32px RX100'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const span = this.hi - this.lo, step = [1, 2, 5, 10, 20, 50, 100, 200].find(s => span / s <= 5) ?? 400;
    for (let p = Math.ceil(this.lo / step) * step; p < this.hi; p += step) {
      const y = Y(p); if (y < T + 8 || y > B - 6) continue;
      g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke();
      g.fillStyle = 'rgba(190,215,205,0.6)'; g.fillText(p.toFixed(0), R + 12, y);
    }
    const cw = (R - L) / MAX_CANDLES;
    for (let i = 0; i < m.candles.length; i++) {
      const k = m.candles[i], up = k.c >= k.o, x = L + (i + 0.5) * cw;
      g.fillStyle = up ? GREEN : RED;
      g.fillRect(x - 1.5, Y(k.h), 3, Math.max(2, Y(k.l) - Y(k.h)));
      const y0 = Y(Math.max(k.o, k.c)), y1 = Y(Math.min(k.o, k.c));
      g.fillRect(x - cw * 0.36, y0, cw * 0.72, Math.max(3, y1 - y0));
    }
    const up = m.change >= 0, col = up ? GREEN : RED, y = Y(m.price);
    g.setLineDash([8, 8]); g.strokeStyle = col; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = col; g.fillRect(R + 6, y - 22, 138, 44);
    g.fillStyle = '#04100c'; g.font = '700 34px RX100'; g.fillText(m.price.toFixed(2), R + 12, y + 2);
    g.font = '700 62px Technor'; g.fillStyle = '#eef6f1'; g.fillText('BALL', L, 44); const after = L + g.measureText('BALL').width + 26;
    g.font = '700 50px RX100'; g.fillStyle = col;
    g.fillText(`${m.price.toFixed(2)}  ${up ? '+' : ''}${m.change.toFixed(2)}%`, after, 45);
    if (m.state !== 'normal') {
      g.textAlign = 'right'; g.font = '700 62px Technor'; g.fillStyle = m.state === 'bull' ? GREEN : RED;
      g.fillText(`${m.state === 'bull' ? 'BULL MARKET 2X' : 'BEAR MARKET'}  ${Math.ceil(m.stateLeft)}s`, W - 24, 44);
    }
  }
}
