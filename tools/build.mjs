import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist', { recursive: true });
const common = { bundle: true, minify: true, logLevel: 'warning', legalComments: 'none' };
await build({ ...common, entryPoints: ['src/app.ts'], outfile: 'dist/app.js', format: 'iife', platform: 'browser', target: 'chrome130' });
await build({ ...common, entryPoints: ['electron/main.ts', 'electron/preload.ts'], outdir: 'dist', format: 'cjs', platform: 'node', external: ['electron'], target: 'node22' });
cpSync('static', 'dist', { recursive: true });
console.log('Built dist/');
