import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { licences, packageOf, packagesOf, thirdParty, uncredited } from '../scripts/credits.ts';
import { reflow } from '../src/app/lib/reflow.ts';
import { CREDITS, type Credit } from '../src/credits.ts';
import { MODELS } from '../src/models.ts';
import { SOURCES } from '../src/understand/models.ts';

const root = fileURLToPath(new URL('..', import.meta.url)), read = (f: string) => readFileSync(`${root}/${f}`, 'utf8');
const words = (t: string) => t.split(/\s+/).filter(Boolean);

describe('the credits', () => {
  it('name every package that is really in the site, and none that is not', { timeout: 300e3 }, async () => {
    const modules: string[] = [], bundled: { name: string; generateBundle: (o: unknown, b: Record<string, { type: string; modules?: object; originalFileNames?: string[] }>) => void } = {
      name: 'look', generateBundle: (_, b) => { for (const o of Object.values(b)) modules.push(...(o.type === 'chunk' ? Object.keys(o.modules!) : o.originalFileNames!)); },
    };
    // The site's own settings stop a build with an uncredited package, also one that only a worker uses.
    await build({ root, mode: 'fixture', logLevel: 'error', plugins: [bundled], worker: { plugins: () => [bundled] }, build: { write: false } });
    const found = packagesOf(modules);
    expect([...found]).toEqual(expect.arrayContaining(['preact', '@huggingface/transformers', '@huggingface/jinja', '@huggingface/tokenizers', 'onnxruntime-web']));
    expect(uncredited(found)).toEqual([]);
    expect(CREDITS.flatMap(c => c.packages ?? []).filter(p => !found.has(p)), 'no longer in the site').toEqual([]);
  });
  it('notice a package that nobody added', () => {
    expect(uncredited(['preact', 'left-pad'])).toEqual(['left-pad']);
    expect(['/x/node_modules/@a/b/dist/c.js', '/x/node_modules/.pnpm/d@1/node_modules/d/e.js?worker', '\0vite/preload-helper.js', '\0rolldown/runtime.js', '/x/src/app.tsx'].map(packageOf)).toEqual(['@a/b', 'd', 'vite', 'rolldown', null]);
  });
  it('name every model', () => expect([...new Set([...MODELS, ...SOURCES].map(m => m.id as string))].sort()).toEqual(CREDITS.flatMap(c => c.models ?? []).sort()));
  it('name every voice that speaks', () => {
    const exam = JSON.parse(read('scripts/audio-gese-7.json')) as { voice: string }, general = JSON.parse(read('scripts/audio-general.json')) as { voices: Record<string, string>; changes: Record<string, { voice?: string }> };
    for (const v of [exam.voice, ...Object.values(general.voices), ...Object.values(general.changes).flatMap(c => c.voice ?? [])]) expect(CREDITS.find(c => c.id === 'kokoro')!.use).toContain(v);
  });
  it('have an address, a home and a real licence text each', () => {
    const texts = licences(), sign: Record<string, RegExp> = { MIT: /Permission is hereby granted, free of charge/, 'Apache 2.0': /Apache License\s+Version 2\.0, January 2004/, 'SIL Open Font License 1.1': /SIL OPEN FONT LICENSE Version 1\.1/ };
    expect(new Set([...CREDITS.map(c => c.id), 'tools']).size).toBe(CREDITS.length + 1);
    for (const c of CREDITS) { expect(c.id).toMatch(/^[a-z0-9-]+$/); expect(c.home).toMatch(/^https:/); expect(texts[c.id], c.id).toMatch(sign[c.licence]!); for (const t of c.texts) expect(!!t.from, t.file).toBe(t.file.startsWith('licences/')); }
    expect(texts.vite).not.toMatch(/jridgewell/);
  });
  it('hold the notices of the ONNX Runtime that is installed', () => {
    const commit = read('node_modules/onnxruntime-web/__commit.txt').trim();
    for (const t of CREDITS.find(c => c.id === 'onnxruntime')!.texts) expect(t.from, 'copy both files again from this commit').toContain(commit);
  });
  it('are all in the plain file, whole', () => {
    const all = thirdParty(), texts = licences();
    for (const c of CREDITS) { expect(all).toContain(`${c.name}\n${c.home}\nLicence: ${c.licence}`); expect(all).toContain(texts[c.id]); }
    for (const m of SOURCES) expect(all).toContain(`${m.repo}, an ONNX copy, unchanged (revision ${m.revision})`);
  });
  it('need one object more for one thing more', () => {
    const more: Credit = { id: 'new', name: 'New', what: 'A.', use: 'B.', where: 'app', licence: 'MIT', home: 'https://example.com', packages: ['left-pad'], texts: [{ file: 'node_modules/preact/LICENSE' }] };
    expect(licences([more]).new).toMatch(/Permission/); expect(thirdParty([more])).toContain('left-pad'); expect(uncredited(['left-pad'], [more])).toEqual([]);
    expect(() => licences([{ ...more, texts: [{ file: 'node_modules/preact/LICENSE', until: 'not there' }] }])).toThrow(/no longer holds/);
  });
});

describe('a licence on a narrow screen', () => {
  it('keeps every word of every text', () => { for (const [id, t] of Object.entries(licences())) expect(words(reflow(t)), id).toEqual(words(t)); });
  it('joins the lines of a paragraph, and leaves titles, lists and names alone', () => {
    const long = 'x'.repeat(60);
    expect(reflow(`   MIT License\n\n${long}\n  goes on\n\nend`)).toBe(`MIT License\n\n${long} goes on\n\nend`);
    for (const next of ['* one', '- one', '1. one', '(a) one', 'Copyright (c) 2020', '-----']) expect(reflow(`${long}\n${next}`)).toBe(`${long}\n${next}`);
  });
});
