import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as old from './fixture/state-5.ts';
import * as now from '../src/app/lib/state.ts';
import type { Exam } from '../src/app/lib/types.ts';
import { hearing } from './fixture/content.ts';
import { print, printsOf } from './fixture/heard-same.ts';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)), read = (p: string) => readFileSync(at(p)), before = JSON.parse(String(read('./fixture/heard-same.json'))) as { content: string; audio: string; sounds: string; real: Record<string, string>; fake: Record<string, string> };

/**
 * The listening of LanguageCert General goes on as it did before that of IELTS came. The prints were made with the code of commit 9e2099f.
 * Whoever changes its content or its sounds on purpose replaces the prints with those that this test shows. The pages have prints of their own: see e2e/same.mjs.
 */
describe('the listening of LanguageCert General', () => {
  it('has the same content, and is made in the same way', () => { expect(print(read('../content/languagecert-general.json'))).toBe(before.content); expect(print(read('../scripts/audio-languagecert-general.json'))).toBe(before.audio); });
  it('has the same sounds', () => { const folder = at('../public/audio/languagecert-general'); expect(print(readdirSync(folder).sort().map(f => `${f} ${statSync(`${folder}/${f}`).size}`).join('\n'))).toBe(before.sounds); });
  it('goes on in the same way, cue by cue', () => { expect(printsOf(JSON.parse(String(read('../content/languagecert-general.json'))) as Exam)).toEqual(before.real); });
  it('does so with made-up content too', () => { expect(printsOf(hearing())).toEqual(before.fake); });
});

/** An older version of the app on another device may get a practice of a part that it does not have. It keeps it, and gives it back. */
describe('a practice of a part that this version of the app may not know', () => {
  const p: now.Practice = { id: 'fake-1', at: 1e12, phase: 'enquiry', about: ['u1-enquiry-a', 'u1-enquiry-b'], secs: 400, turns: 0, ticked: [], missed: [], markedAt: 0, score: [7, 10] };
  it.each([['the state as it is now', now], ['the state of version 5 as it was first published', old]] as const)('is read, joined and written by %s', (_, s) => {
    const text = JSON.stringify(s.addPractice(s.newState(1), 'ielts-ukvi', p)), theirs = s.parseState(JSON.parse(text)), both = s.mergeStates(s.addPractice(s.newState(1), 'gese-7', { ...p, id: 'fake-2', phase: 'topic' }), theirs), again = s.parseState(JSON.parse(JSON.stringify(both)));
    expect(JSON.stringify(theirs)).toBe(text); for (const x of [both, again]) { expect(x.exams['ielts-ukvi']!.practices).toEqual([p]); expect(x.exams['gese-7']!.practices).toHaveLength(1); } expect(again.v).toBe(5);
  });
});
