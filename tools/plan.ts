// Draws a plan of every floor as SVG, to check the layout by eye. Usage: npm run plan > plan.svg
import { Rail } from '../src/physics/world';
import { BUMPERS, FLIPPERS, POCKETS, RAILS, ROTORS, SENSORS, shapes, TABLE_L, ZONE_NAMES } from '../src/table/layout';
const col: Record<string, string> = { outer: '#0a8', guide: '#668', green: '#0a5', red: '#d33', gold: '#c80', blue: '#28d', violet: '#85d', rubber: '#333', hidden: '#999' };
const out: string[] = [], X = (f: number, x: number) => 34 + x + f * 122, Y = (y: number) => 262 - y;
[0, 1, 2].forEach(f => {
  for (let v = 0; v <= 250; v += 10) out.push(`<path d="M${X(f, 0)} ${Y(v)}h104" stroke="#eee" stroke-width=".15"/>`, `<text x="${X(f, -5)}" y="${Y(v)}" font-size="2.4" fill="#aaa">${v}</text>`);
  for (let v = 0; v <= 100; v += 10) out.push(`<path d="M${X(f, v)} ${Y(0)}v-250" stroke="#eee" stroke-width=".15"/>`, `<text x="${X(f, v)}" y="${Y(-5)}" font-size="2.4" fill="#aaa">${v}</text>`);
});
for (const s of shapes) {
  const c = col[s.style], f = s.floor;
  if (s.kind === 'circle') out.push(`<circle cx="${X(f, s.x1)}" cy="${Y(s.y1)}" r="${s.r}" fill="${s.off ? 'none' : c}" stroke="${c}" stroke-width=".2"/>`);
  else if (s.kind === 'seg') out.push(`<path d="M${X(f, s.x1)} ${Y(s.y1)}L${X(f, s.x2)} ${Y(s.y2)}" stroke="${s.oneWay ? '#f0f' : s.id ? '#e0a' : c}" stroke-width="${s.r * 2}" stroke-linecap="round"/>`);
  else out.push(`<path d="M${X(f, s.x1 + Math.cos(s.a0) * s.R)} ${Y(s.y1 + Math.sin(s.a0) * s.R)}A${s.R} ${s.R} 0 0 0 ${X(f, s.x1 + Math.cos(s.a1) * s.R)} ${Y(s.y1 + Math.sin(s.a1) * s.R)}" fill="none" stroke="${c}" stroke-width="${s.r * 2}"/>`);
}
for (const q of FLIPPERS) for (const [a, o] of [[q.rest, 1], [q.up, 0.3]]) out.push(`<path d="M${X(q.floor, q.x)} ${Y(q.y)}l${Math.cos(a) * q.len * q.side} ${-Math.sin(a) * q.len}" stroke="#06f" opacity="${o}" stroke-width="${q.r1 * 1.6}" stroke-linecap="round"/><text x="${X(q.floor, q.x)}" y="${Y(q.y - 3)}" font-size="2.4">${q.id}</text>`);
for (const r of ROTORS) out.push(`<circle cx="${X(r.floor, r.x)}" cy="${Y(r.y)}" r="${r.len}" fill="none" stroke="#f60" stroke-width=".4"/>`);
for (const p of POCKETS) out.push(`<circle cx="${X(p.floor, p.x)}" cy="${Y(p.y)}" r="1.5"/><text x="${X(p.floor, p.x)}" y="${Y(p.y + 2)}" font-size="2.2">${p.id}</text>`);
for (const s of SENSORS) out.push(`<rect x="${X(s.floor, s.x - s.hw)}" y="${Y(s.y + s.hh)}" width="${s.hw * 2}" height="${s.hh * 2}" fill="#fc0" opacity=".35"/>`);
for (const b of BUMPERS) out.push(`<text x="${X(b.floor, b.x)}" y="${Y(b.y)}" font-size="1.8" fill="#fff" text-anchor="middle">${b.label}</text>`);
for (const d of RAILS) { const r = new Rail(d), pts: string[] = []; for (let i = 0; i < r.n; i += 6) pts.push(`${X(0, r.x[i])},${Y(r.y[i])}`); for (const f of new Set([d.from, d.to])) out.push(`<polyline points="${pts.map(p => { const [a, b] = p.split(','); return +a + f * 122 + ',' + b; }).join(' ')}" fill="none" stroke="${col[d.color]}" stroke-width=".7" stroke-dasharray="${d.look === 'tunnel' ? '1.5 1' : ''}" opacity=".7"/>`); }
console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 ${TABLE_L + 24}" font-family="sans-serif"><rect width="400" height="280" fill="#fff"/>${out.join('')}<text x="34" y="6" font-size="4">${ZONE_NAMES.join(', ')}</text></svg>`);
