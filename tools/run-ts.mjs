// Bundles a TypeScript file and runs it in Node: node tools/run-ts.mjs file.ts [args]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [file, ...rest] = process.argv.slice(2);
mkdirSync('.tmp', { recursive: true });
// A file of its own, so several runs side by side never read each other's half-written bundle.
const out = resolve('.tmp', `${file.replace(/[\\/]/g, '_')}-${process.pid}.mjs`);
process.on('exit', () => rmSync(out, { force: true }));
await build({ entryPoints: [file], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
process.argv = [process.argv[0], out, ...rest];
await import(pathToFileURL(out).href);
