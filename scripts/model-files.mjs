// Puts the models that understand the learner on our own site, before each build: node scripts/model-files.mjs [--models <folder with copies>] [--out public/models]
// Each part is at most 16 MiB (Cloudflare refuses files over 25 MiB), is named after its SHA-256, and is checked against it.
// Parts that are already there are kept. If some cannot be had, this still succeeds: the app matters more than the trial of its models.
import { parseArgs } from 'node:util';
import { getModels, summary } from './models.ts';

const { values: args } = parseArgs({ options: { models: { type: 'string' }, out: { type: 'string', default: 'public/models' } } }), begun = Date.now();
try {
  const { status, fetched } = await getModels(args.out, { copies: args.models, log: m => console.log(m) });
  const from = Object.entries(fetched).map(([name, n]) => `${Math.round(n / 1e6)} MB from ${name}`).join(', ') || 'nothing had to be fetched';
  console.log(`Getting the models took ${Math.round((Date.now() - begun) / 1000)} s: ${from}.\n${summary(status)}`);
} catch (e) { console.error('Getting the models failed. The build goes on without them.', e); }
process.exit(0); // a connection that hangs must not hold up the build
