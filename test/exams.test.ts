import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { worker } from '../scripts/worker.ts';
import { EXAMS, aboutNames, loadExam, offered } from '../src/app/lib/exams.ts';
import { nextStep, oftenMissed } from '../src/app/lib/next.ts';
import { addPractice, changeTopic, keyOf, newState } from '../src/app/lib/state.ts';
import { SIGNS } from '../src/app/lib/topic.ts';
import { LEVELS, PHASES, SYLLABUS, helpOf, linesOf, minutesOf, phasesOf, type Exam } from '../src/app/lib/types.ts';
import { ABOUT } from '../src/app/screens/abouts.tsx';
import { DOES } from '../src/app/screens/Models.tsx';
import { fixture, short } from './fixture/content.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the exams that the app offers', () => {
  it('are listed once each, and are not a set of the service worker', () => { const ids = EXAMS.map(e => e.id); expect(new Set(ids).size).toBe(ids.length); for (const id of ids) { expect(id).toMatch(/^[a-z][a-z0-9-]*$/); expect(['more', 'sounds', 'app']).not.toContain(id); } });
  it.each(EXAMS)('has all that $id needs', ({ id, level, provider }) => {
    const e = JSON.parse(read(`../content/${id}.json`)) as Exam, syllabus = SYLLABUS[id]!, about = ABOUT[id]!, voice = new Set(readdirSync(new URL(`../public/audio/${id}/`, import.meta.url)));
    expect([e.id, e.level, syllabus.level]).toEqual([id, level, level]); expect(LEVELS).toContain(level); expect(e.name).toContain(provider);
    expect(phasesOf(e).length).toBeGreaterThan(0); for (const p of phasesOf(e)) { expect(e[p], p).toBeDefined(); expect(about.parts[p]?.text, p).toBeTruthy(); expect(minutesOf(e, p)).toBeGreaterThan(0); }
    expect(Object.keys(about.parts).sort()).toEqual(phasesOf(e).sort()); expect(about.how + about.marks + about.pages).not.toContain('undefined');
    expect(e.conversation.areas.map(a => a.id).sort()).toEqual([...syllabus.areas].sort()); expect(Object.entries(SIGNS[id]!).map(([k, x]) => [k, x.name])).toEqual(syllabus.areas.map(a => [a, e.conversation.areas.find(x => x.id === a)!.title]));
    for (const f of syllabus.functions) expect(DOES[f], f).toBeTruthy(); expect(linesOf(e).filter(l => !voice.has(`${l.id}.mp3`))).toEqual([]);
  });
  it('come from a file of their own, loaded when needed', async () => {
    expect((await loadExam('gese-7'))!.name).toBe(fixture().name); expect(offered('no-such-exam')).toBe(EXAMS[0]);
    expect(read('../src/app/lib/exams.ts')).not.toMatch(/^import .*#content/m); // or all of them would be in the first file that a visitor waits for
  });
});

describe('an exam with other parts', () => {
  const e = short(), done = (phase: 'topic' | 'interactive' | 'conversation', at: number, missed: string[] = [], about: string[] = []) => ({ id: `${phase}-${at}`, at, phase, about, secs: 60, turns: 2, ticked: [], missed: missed.map(m => keyOf(phase, m)), markedAt: 0 });
  it('names only its own', () => {
    expect(phasesOf(e)).toEqual(['topic', 'conversation']); expect(phasesOf(fixture())).toEqual(PHASES); expect([minutesOf(e, 'topic'), minutesOf(e, 'interactive')]).toEqual([5, 0]); expect(helpOf(e, 'interactive')).toEqual({ checklist: [], phrases: [] });
    expect(linesOf(e).some(l => l.id.startsWith('task-'))).toBe(false); expect(aboutNames(e, ['task-1', 'education', 'gone'])).toEqual(['Fake area education']); expect(aboutNames(fixture(), ['task-1'])).toEqual(['Fake situation 1']); expect(aboutNames(null, ['education'])).toEqual([]);
  });
  it('is never led to a part that it does not have', () => {
    let s = changeTopic(newState(), e.id, 'Bees', []); expect(nextStep(s, e)).toBe('topic'); s = addPractice(s, e.id, done('topic', 5)); expect(nextStep(s, e)).toBe('conversation'); s = addPractice(s, e.id, done('conversation', 6)); expect(nextStep(s, e)).toBe('topic');
    for (const at of [7, 8]) s = addPractice(s, e.id, done('interactive', at, ['Fake interactive check 1'])); expect(nextStep(s, e)).toBe('topic'); expect(oftenMissed(s, e)).toEqual([]); expect(oftenMissed(s, { ...fixture(), id: e.id })).toHaveLength(1);
  });
});

describe('the voices in the service worker', () => {
  /** Runs the worker with a store in memory. `say` is a message from a page. */
  function run() {
    const bytes = (n: number) => new Uint8Array(n).fill(n), voices = { 'gese-7': { 'audio/gese-7/a.mp3': bytes(1), 'audio/gese-7/b.mp3': bytes(2) }, other: { 'audio/other/a.mp3': bytes(3) } }, more = { 'audio/general/x.mp3': bytes(4) }, all: Record<string, Uint8Array> = { ...voices['gese-7'], ...voices.other, ...more };
    const on: Record<string, (e: unknown) => void> = {}, kept = new Map<string, unknown>(), told: Record<string, unknown>[] = [], asked: string[] = [], page = { postMessage: (m: Record<string, unknown>) => told.push(m) };
    const store = { put: async (k: string, v: unknown) => { kept.set(k, v); }, keys: async () => [...kept.keys()].map(url => ({ url })), match: async (k: string) => kept.get(k), delete: async (r: { url: string }) => kept.delete(r.url), addAll: async () => {} };
    const self = { addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; }, clients: { matchAll: async () => [page], claim: async () => {} }, registration: {}, navigator: {} };
    runInNewContext(worker(read('../src/app/sw.js'), 'v', [''], voices, more), { self, caches: { open: async () => store, keys: async () => [] }, location: { href: 'https://app.example/sw.js', origin: 'https://app.example' }, URL, Response, Request, crypto, Uint8Array, AbortSignal, fetch: async (url: string) => { asked.push(url.slice('https://app.example/'.length)); return new Response(all[asked.at(-1)!] as BodyInit); } });
    const wait = async (type: string, e: object) => { const jobs: Promise<unknown>[] = []; on[type]!({ ...e, waitUntil: (p: Promise<unknown>) => jobs.push(p) }); await Promise.all(jobs); };
    return { asked, told, kept, say: (data: object) => wait('message', { data, source: page }), activate: () => wait('activate', {}) };
  }
  it('are stored one at a time: only the one that the page asks for', async () => {
    const w = run(); await w.say({ other: 'fill' }); expect(w.asked).toEqual(['audio/other/a.mp3']); expect(w.told.at(-1)).toEqual({ other: { have: 1, total: 1, state: 'done', why: undefined } });
    await w.say({ 'gese-7': 'look' }); expect(w.told.at(-1)).toMatchObject({ 'gese-7': { have: 0, total: 2, state: 'part' } }); expect(w.asked).toHaveLength(1);
  });
  it('stay when another exam is chosen, and through an update', async () => { const w = run(); await w.say({ 'gese-7': 'fill' }); await w.say({ other: 'fill' }); expect(w.kept.size).toBe(3); w.kept.set('https://app.example/audio/gone.mp3?0', 0); await w.activate(); expect(w.kept.size).toBe(3); expect([...w.kept.keys()].every(k => /audio\/(gese-7|other)\//.test(k))).toBe(true); });
  it('still answer a page of the version before, which knows one voice', async () => {
    const w = run(); await w.say({ sounds: 'fill' }); expect(w.asked.sort()).toEqual(['audio/gese-7/a.mp3', 'audio/gese-7/b.mp3']); expect(w.told.at(-1)!.sounds).toEqual({ have: 2, total: 2, state: 'done', why: undefined });
    const n = w.told.length; await w.say({ 'gese-7': 'look', sounds: 'look' }); expect(w.told).toHaveLength(n + 1); // a new page says both, for a worker of the version before, and hears one answer
  });
});
