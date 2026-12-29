import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CREDITS, PLACES, TOOLS, type Credit, type Text } from '../src/credits.ts';
import { MODELS } from '../src/models.ts';
import { OURS, SOURCE } from '../src/ours.ts';
import { SOURCES as CHATS, VOICE } from '../src/trial-chat/models.ts';
import { SOURCES } from '../src/understand/models.ts';

const read = (file: string) => readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8');
const LINE = '='.repeat(72);

function textOf({ file, until }: Text): string {
  const all = read(file).replace(/\r\n/g, '\n'), end = until ? all.indexOf(until) : all.length;
  if (end < 0) throw new Error(`${file} no longer holds “${until}”. Check what its licence says now.`);
  const text = all.slice(0, end).replace(/^(?:[ \t]*\n)+/, '').trimEnd();
  if (!text) throw new Error(`${file} is empty`);
  return text;
}
const joined = (c: Credit) => c.texts.map(t => `${t.title ? `${t.title}\n\n` : ''}${textOf(t)}`).join(`\n\n${LINE}\n\n`);
/** The licence texts by the id of their credit, for the credits page. */
export const licences = (credits = CREDITS): Record<string, string> => Object.fromEntries(credits.map(c => [c.id, joined(c)]));

/** All of it as one plain file. */
export function thirdParty(credits = CREDITS): string {
  const models = [...new Map([...[...MODELS, ...SOURCES, VOICE].map(m => ({ ...m, made: 'an ONNX copy' })), ...Object.values(CHATS).map(m => ({ ...m, made: 'a LiteRT-LM copy' }))].map(m => [m.id as string, m])).values()];
  const about = (c: Credit) => [
    c.name, c.home, `Licence: ${c.licence}`, '', c.what, c.use, PLACES[c.where],
    ...(c.packages ? [`Packages: ${c.packages.join(', ')}`] : []),
    ...(c.models ?? []).map(id => { const m = models.find(x => x.id === id); if (!m) throw new Error(`${c.id}: there is no model “${id}”`); return `Model: ${m.repo}, ${m.made}, unchanged (revision ${m.revision})`; }),
    ...c.texts.filter(t => t.from).map(t => `Text from: ${t.from}`),
  ].join('\n');
  const tools = `Tools\n\nWe also work with these. They are not part of the site.\n\n${TOOLS.map(t => `${t.name} (${t.licence}): ${t.use}.`).join('\n')}`;
  return `Speakeasy\n${SOURCE}\n\n${OURS}\n\n${LINE}\n${LINE}\n\nSoftware, fonts, voice and models used by this site\n\n${[...credits.map(c => `${about(c)}\n\n${'-'.repeat(72)}\n\n${joined(c)}`), tools].join(`\n\n${LINE}\n${LINE}\n\n`)}\n`;
}

/** The npm package a module is part of, or null for our own code. Some tools name the modules they add “vite/…” and “rolldown/…”. */
export function packageOf(id: string): string | null {
  const at = id.replaceAll('\\', '/').replace(/^\0/, ''), inside = at.split('node_modules/').at(-1)!;
  return at.includes('node_modules/') ? /^(?:@[^/]+\/)?[^/?]+/.exec(inside)?.[0] ?? null : /^(vite|rolldown)\//.exec(at)?.[1] ?? null;
}
/** Every package in a list of modules, with those that a finished file already holds: such files, or their source maps, name what went into them. */
export function packagesOf(modules: Iterable<string>): Set<string> {
  const found = new Set<string>(), add = (id: string) => { const p = packageOf(id); if (p) found.add(p); return p; };
  for (const id of modules) {
    const file = id.split('?')[0]!;
    if (!add(id) || !/\.[cm]?js$/.test(file) || !existsSync(file)) continue;
    for (const [, inner] of readFileSync(file, 'utf8').matchAll(/^\/\/ (\S*node_modules\/\S+)$/gm)) add(inner!);
    if (existsSync(`${file}.map`)) for (const s of (JSON.parse(readFileSync(`${file}.map`, 'utf8')) as { sources?: string[] }).sources ?? []) if (s.includes('node_modules/')) add(s);
  }
  return found;
}
export const uncredited = (packages: Iterable<string>, credits = CREDITS): string[] => [...packages].filter(p => !credits.some(c => c.packages?.includes(p))).sort();
