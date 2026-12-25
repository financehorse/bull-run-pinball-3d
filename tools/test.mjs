// Bundles every test file, then runs them side by side.
import { build } from 'esbuild';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const files = readdirSync('tests').filter(f => f.endsWith('.test.ts'));
await build({ entryPoints: files.map(f => 'tests/' + f), bundle: true, platform: 'node', format: 'esm', outdir: '.tmp/tests', outExtension: { '.js': '.mjs' }, logLevel: 'error' });
process.exit(spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...files.map(f => '.tmp/tests/' + f.replace('.ts', '.mjs'))], { stdio: 'inherit' }).status ?? 1);
