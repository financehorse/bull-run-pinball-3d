// Shows what each flipper can reach: rolls a ball down each flipper, flips at many different moments, lists what it hits first.
import { shotMap } from '../tests/aim';
import { FLIPPERS } from '../src/table/layout';
const only = process.argv[2]?.split(',');
for (const f of FLIPPERS) if (!only || only.includes(f.id)) { const { n, hits } = shotMap(f.id); console.log(f.id.padEnd(3), String(n).padEnd(4), [...hits].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k}:${((c / n) * 100).toFixed(0)}%`).join('  ')); }
