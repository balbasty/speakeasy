// Builds once, then runs the browser tests for every size at the same time. Builds in parallel from one folder get in each other's way.
import { spawn, execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), dist = `dist-e2e/sizes-${process.pid}`;
execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'fixture', '--outDir', dist, '--emptyOutDir'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
const codes = await Promise.all(['phone', 'tablet', 'laptop'].map(size => new Promise(done => {
  const run = spawn(process.execPath, [join(root, 'e2e/run.mjs'), '--size', size, '--dist', dist, ...process.argv.slice(2)], { cwd: root });
  for (const [from, to] of [[run.stdout, process.stdout], [run.stderr, process.stderr]]) { from.setEncoding('utf8'); let rest = ''; from.on('data', d => { const lines = (rest + d).split('\n'); rest = lines.pop(); for (const l of lines) to.write(`${size.padEnd(6)} ${l}\n`); }); }
  run.on('close', code => done(code));
})));
rmSync(join(root, dist), { recursive: true, force: true });
process.exit(codes.some(c => c !== 0) ? 1 : 0);
