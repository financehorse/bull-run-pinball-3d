// Drops a ball on every spot of every floor with no flipping, and lists the places where one gets stuck. Args: part, parts.
import { sweep } from '../tests/drops';
const [part, parts] = [+(process.argv[2] ?? 0), +(process.argv[3] ?? 1)];
const r = sweep(part, parts), at: Record<string, number> = {};
for (const s of r.stuck) at[s.at] = (at[s.at] ?? 0) + 1;
console.log(`${r.n} drops, ${r.stuck.length} stuck, longest ${r.longest.toFixed(1)}s from ${r.from}`, Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' x' + v).join('  '));
