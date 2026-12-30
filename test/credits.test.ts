import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { licences, packageOf, packagesOf, thirdParty, uncredited } from '../scripts/credits.ts';
import { reflow } from '../src/app/lib/reflow.ts';
import { CREDITS, type Credit } from '../src/credits.ts';
import type { Manifest } from '../scripts/audio-lines.ts';
import { ALL as OFFERED } from '../src/app/lib/exams.ts';
import { BANKED } from '../scripts/check-items.ts';
import { PEOPLE } from '../src/app/lib/people.ts';
import { MODELS } from '../src/models.ts';
import { OURS } from '../src/ours.ts';
import { SOURCES as CHATS, VOICE } from '../src/trial-chat/models.ts';
import { PEOPLE as READERS } from '../src/trial-chat/piper/people.ts';
import { SOURCES } from '../src/understand/models.ts';

/** Those with an examiner, who has a voice. */
const ALL = OFFERED.filter(e => !BANKED.includes(e.id));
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
    expect([...found]).toEqual(expect.arrayContaining(['preact', '@huggingface/transformers', '@huggingface/jinja', '@huggingface/tokenizers', 'onnxruntime-web', '@litert-lm/core']));
    expect(uncredited(found)).toEqual([]);
    expect(CREDITS.flatMap(c => c.packages ?? []).filter(p => !found.has(p)), 'no longer in the site').toEqual([]);
  });
  it('notice a package that nobody added', () => {
    expect(uncredited(['preact', 'left-pad'])).toEqual(['left-pad']);
    expect(['/x/node_modules/@a/b/dist/c.js', '/x/node_modules/.pnpm/d@1/node_modules/d/e.js?worker', '\0vite/preload-helper.js', '\0rolldown/runtime.js', '/x/src/app.tsx'].map(packageOf)).toEqual(['@a/b', 'd', 'vite', 'rolldown', null]);
  });
  it('name every model', () => expect([...new Set([...MODELS, ...SOURCES, ...Object.values(CHATS), VOICE].map(m => m.id as string))].sort()).toEqual(CREDITS.flatMap(c => c.models ?? []).sort()));
  it('name every voice that speaks', () => {
    const exam = JSON.parse(read('scripts/audio-gese-7.json')) as { voice: string }, general = JSON.parse(read('scripts/audio-general.json')) as { voices: Record<string, string>; changes: Record<string, { voice?: string }> };
    for (const v of [exam.voice, ...Object.values(general.voices), ...Object.values(general.changes).flatMap(c => c.voice ?? [])]) expect(CREDITS.find(c => c.id === 'kokoro')!.use).toContain(v);
    for (const { id } of ALL) { const m = JSON.parse(read(`scripts/audio-${id}.json`)) as Manifest; for (const v of [m.voice!, ...Object.values(m.voices ?? {}), ...Object.values(m.by ?? {}).flatMap(b => b.voice ?? []), ...Object.values(m.casts ?? {}).flat()]) expect(CREDITS.find(c => c.id === 'kokoro')!.use, id).toContain(v); }
  });
  it('name every person who can be the examiner, with the licence of the voice', () => {
    for (const p of PEOPLE) { const c = CREDITS.find(x => x.id === p.credit)!; expect(c, p.id).toBeDefined(); expect(c.use).toContain(p.credit === 'kokoro' ? p.voice : p.label); if (p.speaker) expect(c.use).toContain(`${p.label} (${p.speaker})`); if (p.engine === 'piper') expect(`${c.licence} ${c.what}`).toMatch(/^CC BY 4\.0 .*Centre for Speech Technology Research \(CSTR\), University of Edinburgh/); }
  });
  it('put our recordings of these people under our own licence, with the credit of the voice', () => { expect(OURS).toMatch(/recordings are under .*CC BY 4\.0\), also the recordings of other people as the examiner\..*Alba or VCTK, credit the Centre for Speech Technology Research \(CSTR\), University of Edinburgh/); });
  it('name every person who can read the replies of the large models', () => { for (const p of READERS) expect(CREDITS.find(c => c.id === 'piper')!.use).toContain(p.id); });
  it('have an address, a home and a real licence text each', () => {
    const texts = licences(), sign: Record<string, RegExp> = { MIT: /Permission is hereby granted, free of charge/, 'Apache 2.0': /Apache License\s+Version 2\.0, January 2004/, 'SIL Open Font License 1.1': /SIL OPEN FONT LICENSE Version 1\.1/, 'CC BY 4.0': /Creative Commons Attribution 4\.0 International/, 'GPL 3 or later': /GNU GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007/ };
    expect(new Set([...CREDITS.map(c => c.id), 'tools']).size).toBe(CREDITS.length + 1);
    for (const c of CREDITS) { expect(c.id).toMatch(/^[a-z0-9-]+$/); expect(c.home).toMatch(/^https:/); expect(texts[c.id], c.id).toMatch(sign[c.licence]!); for (const t of c.texts) expect(!!t.from, t.file).toBe(t.file.startsWith('licences/')); }
    expect(texts.vite).not.toMatch(/jridgewell/);
  });
  it('hold the notices of the ONNX Runtime that is installed', () => {
    const commit = read('node_modules/onnxruntime-web/__commit.txt').trim();
    for (const t of CREDITS.find(c => c.id === 'onnxruntime')!.texts) expect(t.from, 'copy both files again from this commit').toContain(commit);
  });
  it('hold the notices of the LiteRT-LM that is installed, and name every part that its files name', () => {
    const { version } = JSON.parse(read('node_modules/@litert-lm/core/package.json')) as { version: string }, notices = read('licences/litert-lm-notices.txt').replaceAll('-', '_').toLowerCase();
    expect(notices, 'run scripts/litert-notices.mjs').toContain(`litert_lm ${version}\n`); expect(CREDITS.find(c => c.id === 'litert-lm')!.texts[0]!.from).toContain(`/v${version}/`);
    const named = new Set([...readFileSync(`${root}/node_modules/@litert-lm/core/wasm/litertlm_wasm_internal.wasm`, 'latin1').matchAll(/third_party\/rust\/([a-z0-9_]+)\/v/g)].map(m => m[1]!));
    expect(named.size).toBeGreaterThan(30); expect([...named].filter(n => !notices.includes(`\n${n} `))).toEqual([]);
  });
  it('are all in the plain file, whole', () => {
    const all = thirdParty(), texts = licences();
    for (const c of CREDITS) { expect(all).toContain(`${c.name}\n${c.home}\nLicence: ${c.licence}`); expect(all).toContain(texts[c.id]); }
    for (const m of Object.values(CHATS)) expect(all).toContain(`${m.repo}, a LiteRT-LM copy, unchanged (revision ${m.revision})`);
    for (const m of [...SOURCES, VOICE]) expect(all).toContain(`${m.repo}, an ONNX copy, unchanged (revision ${m.revision})`);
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
