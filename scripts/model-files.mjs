// Puts the models on our own site, before each build: node scripts/model-files.mjs [--models <folder with copies>] [--out public/models] [--release models-2]
// With --release it gets only the models of that release, and stops with an error if one is missing. That is for the workflow that makes the release.
// Each part is at most 16 MiB (Cloudflare refuses files over 25 MiB), is named after its SHA-256, and is checked against it.
// Parts that are already there are kept. If some cannot be had, this still succeeds: the app matters more than the trial of its models.
import { parseArgs } from 'node:util';
import { SERVED } from '../src/served.ts';
import { getModels, summary } from './models.ts';

const { values: args } = parseArgs({ options: { models: { type: 'string' }, out: { type: 'string', default: 'public/models' }, release: { type: 'string' } } }), begun = Date.now(), sources = args.release ? SERVED.filter(s => s.release === args.release) : SERVED;
if (!sources.length) { console.error(`No model belongs to ${args.release}`); process.exit(1); }
try {
  const { status, fetched } = await getModels(args.out, { copies: args.models, sources, log: m => console.log(m) });
  const from = Object.entries(fetched).map(([name, n]) => `${Math.round(n / 1e6)} MB from ${name}`).join(', ') || 'nothing had to be fetched';
  console.log(`Getting the models took ${Math.round((Date.now() - begun) / 1000)} s: ${from}.\n${summary(status)}`);
  if (args.release && Object.keys(status.missing).length) process.exit(1);
} catch (e) { console.error('Getting the models failed. The build goes on without them.', e); if (args.release) process.exit(1); }
process.exit(0); // a connection that hangs must not hold up the build
