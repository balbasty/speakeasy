import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkAudio, checkExam } from '../scripts/check-exam.ts';
import { checkContent, wordList } from '../scripts/check-content.ts';
import { APP_CSP, chatCsp, EXAMINER_CSP, headersFile, headersFor, PAGE_CSP, redirectFor, SYNC_HOSTS, TEXT_CSP } from '../scripts/headers.ts';
import { filesOf, worker } from '../scripts/worker.ts';
import { linesOf } from '../src/app/lib/types.ts';
import { fixture } from './fixture/content.ts';

describe('the content check', () => {
  it('accepts content in the agreed format', () => expect(checkExam(fixture())).toEqual([]));
  const wrong: [string, (e: any) => void, RegExp][] = [
    ['an unknown field', e => { e.topic.model.author = 'x'; }, /unknown field “author”/], ['a missing field', e => { delete e.interactive.tasks[0].other; }, /“other” is missing/], ['the wrong level', e => { e.level = 'B1'; }, /level/],
    ['a line id used twice', e => { e.closing[0].id = 'hello'; }, /“hello” is already used/], ['a question id used twice', e => { e.conversation.areas[1].questions[0].id = 'task-1'; }, /“task-1” is already used/], ['an id that is a path', e => { e.greeting[0].id = '../hello'; }, /needs an id/],
    ['too few replies', e => { e.interactive.tasks[0].replies.pop(); }, /has 4, but needs 5 to 6/], ['too many words', e => { e.conversation.areas[0].words.push({ word: 'x', meaning: 'x' }, { word: 'y', meaning: 'y' }, { word: 'z', meaning: 'z' }); }, /has 13/], ['too few model turns', e => { e.interactive.tasks[0].model.length = 7; }, /has 7, but needs 8 to 12/],
    ['a missing area', e => { e.conversation.areas.pop(); }, /needs 6/], ['an unknown area', e => { e.conversation.areas[0].id = 'sport'; }, /unknown subject area/], ['an area twice', e => { e.conversation.areas[0].id = 'customs'; }, /appears twice/], ['an unknown function', e => { e.interactive.tasks[0].functions = ['sing']; }, /unknown function/],
    ['a prompt that asks', e => { e.interactive.tasks[0].prompt.text = 'I am moving. What do you think?'; }, /not ask a question/], ['a prompt of one sentence', e => { e.interactive.tasks[0].prompt.text = 'I am moving.'; }, /has 1 sentences/], ['empty text', e => { e.topic.phrases[0].use = ' '; }, /must be text/], ['markup', e => { e.topic.checklist[0] = '<b>x</b>'; }, /symbols/],
    ['the same check twice', e => { e.topic.checklist[1] = e.topic.checklist[0]; }, /appears twice/], ['a list that is not one', e => { e.greeting = 'hello'; }, /must be a list/], ['an exam without a known part', e => { e.mock.parts[0].phase = 'song'; }, /unknown part “song”/], ['a linking line that does not exist', e => { e.mock.parts[1].opening = ['nothing']; }, /not a line of the greeting/], ['parts longer than the exam', e => { e.mock.minutes = 13; }, /less than the parts/], ['a part twice', e => { e.mock.parts[1].phase = 'topic'; }, /appears twice/], ['an exercise for something else', e => { e.mock.parts[0].next[0].item = 'x'; }, /not in the checklist/], ['an exercise outside the app', e => { e.mock.parts[0].next[0].go = 'https://example.com'; }, /page of the app/],
    ['another source', e => { e.source = 'http://example.com'; }, /source/],
  ];
  it.each(wrong)('finds %s', (_, change, says) => { const e = fixture(); change(e); expect(checkExam(e).join('\n')).toMatch(says); });
  it('copes with anything', () => { for (const x of [null, [], 'x', 1, {}, { topic: null, interactive: [], conversation: { areas: [null] } }]) expect(checkExam(x).length).toBeGreaterThan(0); });
  it('needs one real MP3 for each line', () => {
    const e = fixture(), tone = readFileSync(new URL('./fixture/tone.mp3', import.meta.url)), files = new Map<string, Uint8Array>(linesOf(e).map(l => [`${l.id}.mp3`, tone]));
    expect(checkAudio(e, files)).toEqual([]);
    files.delete('hello.mp3'); files.set('bye.mp3', new Uint8Array(900)); files.set('old.mp3', tone); files.set('notes.txt', tone);
    expect(checkAudio(e, files)).toEqual(['audio hello.mp3 is missing', 'audio bye.mp3 is not an MP3 file', 'audio old.mp3 belongs to no line']);
  });
});

describe('the check of GESE Grade 5', () => {
  const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), known = wordList(read('scripts/words-gese-5.txt')), real = () => JSON.parse(read('content/gese-5.json'));
  const all = (e: any) => [...checkExam(e), ...checkContent(e, known)].join('\n');
  it('finds nothing wrong in either exam', () => { expect(all(real())).toBe(''); const seven = JSON.parse(read('content/gese-7.json')); expect([...checkExam(seven), ...checkContent(seven)]).toEqual([]); });
  const wrong: [string, (e: any) => void, RegExp][] = [
    ['a part that this exam does not have', e => { e.interactive = { tasks: [], phrases: [], checklist: [] }; }, /unknown field “interactive”/], ['a function of another grade', e => { e.conversation.areas[0].questions[0].functions = ['advice']; }, /unknown function “advice”/], ['an area of another grade', e => { e.conversation.areas[0].id = 'education'; }, /unknown subject area/],
    ['a topic form without five points', e => { e.topic.ideas[0].points.pop(); }, /has 4, but needs 5/], ['too few lines for the points', e => { e.topic.openers.pop(); }, /openers: has 4, but needs 5/], ['a subject that nobody names', e => { delete e.conversation.areas[0].intro; }, /“intro” is missing/], ['a mock exam without the conversation', e => { e.mock.parts.pop(); }, /mock.parts: has 1/],
    ['a subject with few questions', e => { e.conversation.areas[2].questions.pop(); }, /occasions: has 7, but needs 8/], ['a subject that never needs a function', e => { for (const q of e.conversation.areas[4].questions) q.functions = ['reason']; }, /songs: no question needs the function “future”/], ['a follow-up that does not ask', e => { e.conversation.areas[0].questions[0].followUps[0].text = 'I like it.'; }, /festivals-1-follow-1: is not a question/],
    ['a long sentence', e => { e.conversation.areas[0].questions[0].back.text = 'I like it because it is good and it is free and all my friends go there with me every year.'; }, /a sentence of 21 words/], ['a hard word', e => { e.greeting[0].text = 'Hello. Kindly elaborate.'; }, /greeting-hello: “elaborate” is not in the list/], ['a hard word in an answer', e => { e.conversation.areas[1].questions[0].model.text += ' It is ubiquitous.'; }, /transport-1 model: “ubiquitous”/],
    ['a personal question', e => { e.conversation.areas[5].questions[0].ask.text = 'Have you been to a doctor recently?'; }, /too personal: “doctor”/], ['the same line twice', e => { e.closing[0].text = e.closing[1].text; }, /says the same as/], ['a short answer', e => { e.conversation.areas[0].questions[0].model.text = 'Yes, I do.'; }, /has 3, but needs 45 to 85/], ['curly quotes', e => { e.topic.phrases[0].use = 'to say ‘hello’'; }, /curly/],
  ];
  it.each(wrong)('finds %s', (_, change, says) => { const e = real(); change(e); expect(all(e)).toMatch(says); });
});

describe('the headers Cloudflare sends', () => {
  const hosts = ['https://models.example', 'https://*.files.example'], file = headersFile(hosts), csp = (p: string) => headersFor(file, p)['content-security-policy']!;
  it('let no other file reach another site', () => {
    for (const p of ['/trial', '/trial.html', '/trial-check', '/sw.js', '/privacyx', '/privacy/', '/look.js', '/assets/index-x.js', '/assets/trial-x.js', '/audio/gese-7/x.mp3', '/trial/', '/trials', '/x/trial', '/TRIAL', '/nothing']) expect(csp(p)).toBe(`${APP_CSP}; frame-ancestors 'none'`);
    expect(APP_CSP).not.toMatch(/https?:|unsafe|\*|data:/); expect(APP_CSP).toContain("connect-src 'self';");
  });
  it('let the page of the app reach Google Drive for sync, and no other file of the site', () => {
    for (const p of ['/', '/index.html']) expect(csp(p)).toBe(`${PAGE_CSP}; frame-ancestors 'none'`);
    expect(PAGE_CSP.replace(` ${SYNC_HOSTS.join(' ')}`, '')).toBe(APP_CSP); expect(SYNC_HOSTS).toEqual(['https://www.googleapis.com', 'https://oauth2.googleapis.com']); // nothing else is added, and no script
    for (const p of ['/privacy', '/privacy.html', '/terms', '/terms.html']) expect(csp(p)).toBe(`${TEXT_CSP}; frame-ancestors 'none'`);
    for (const p of ['/sw.js', '/trial', '/trial-examiner', '/trial-chat', '/check/checker-x.js', '/engine/x.mjs', '/assets/index-x.js']) expect(csp(p)).not.toContain('google');
  });
  it('let the examiner trial run its models, and reach no other site', () => {
    for (const p of ['/trial-examiner', '/trial-examiner.html']) expect(csp(p)).toBe(`${EXAMINER_CSP}; frame-ancestors 'none'`);
    for (const p of ['/trial-examiner/', '/trial-examiners', '/models/x.bin']) expect(csp(p)).toBe(`${APP_CSP}; frame-ancestors 'none'`);
    expect(EXAMINER_CSP).toContain("connect-src 'self';"); expect(EXAMINER_CSP).not.toMatch(/https?:|\*|data:|'unsafe/);
  });
  it('let the chat trial reach the model host only, and the app no more than before', () => {
    for (const p of ['/trial-chat', '/trial-chat.html']) { expect(csp(p)).toBe(`${chatCsp(hosts)}; frame-ancestors 'none'`); expect(csp(p)).toContain('https://models.example'); }
    for (const p of ['/trial-chat/', '/trial-chats', '/assets/chat-x.js']) expect(csp(p)).toBe(`${APP_CSP}; frame-ancestors 'none'`);
    expect(APP_CSP).toContain("connect-src 'self';"); expect(APP_CSP).not.toMatch(/https:|wasm-unsafe/); expect(csp('/trial-chat')).not.toMatch(/'unsafe-eval'|'unsafe-inline'/);
  });
  it('let the helper threads of the engine use WebAssembly: they follow the policy of their own file', () => {
    for (const p of ['/engine/ort-wasm-simd-threaded.mjs', '/engine/ort-wasm-simd-threaded.asyncify.0.wasm']) { expect(csp(p)).toBe(`${EXAMINER_CSP}; frame-ancestors 'none'`); expect(headersFor(file, p)['cross-origin-embedder-policy']).toBe('require-corp'); }
    for (const p of ['/engine', '/engines/x', '/x/engine/y']) expect(csp(p)).toBe(`${APP_CSP}; frame-ancestors 'none'`);
  });
  it('are one policy, never two joined together', () => { for (const p of ['/', '/privacy', '/terms', '/trial-examiner', '/trial-examiner.html', '/trial-chat', '/trial-chat.html', '/engine/x.js']) expect(csp(p)).not.toContain(','); });
  it('keep the other protections everywhere', () => { for (const p of ['/', '/trial-chat', '/x']) expect(headersFor(file, p)).toMatchObject({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }); });
  it('would be cut off without the “!”, as the stand-in for Cloudflare shows', () => { expect(headersFor(file.replaceAll('  ! Content-Security-Policy\n', ''), '/trial-chat')['content-security-policy']).toContain(', '); });
  it('lead the addresses of the pages that are gone to the app, and no other', () => {
    const rules = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8');
    for (const p of ['/trial', '/trial/', '/trial.html', '/trial-check', '/trial-check/', '/trial-check.html']) expect(redirectFor(rules, p), p).toEqual({ to: '/', status: 302 });
    for (const p of ['/', '/index.html', '/trial-chat', '/trial-examiner', '/trial-chat.html', '/trials', '/sw.js']) expect(redirectFor(rules, p), p).toBeNull();
  });
  it('stay within what Cloudflare reads', () => { for (const l of file.split('\n')) expect(l.length).toBeLessThan(2000); });
});

describe('the service worker', () => {
  it('has its blanks filled in', () => {
    const sw = worker(readFileSync(new URL('../src/app/sw.js', import.meta.url), 'utf8'), 'abc123', ['', 'a.js'], { 'exam-1': { 'audio/x.mp3': new Uint8Array(3) }, 'exam-2': {} }, { 'audio/general/y.mp3': new Uint8Array(4) });
    expect(sw).toContain("VERSION = 'abc123'"); expect(sw).toContain('FILES = ["","a.js"]'); expect(sw).toMatch(/SETS = \{"exam-1":\{"of":\{"audio\/x\.mp3":"[0-9a-f]{16}"\},"size":3\},"exam-2":\{"of":\{\},"size":0\},"more":\{"of":\{"audio\/general\/y\.mp3":"[0-9a-f]{16}"\},"size":4\}\}/); expect(sw).not.toMatch(/__[A-Z]+__/);
  });
  it('stores what the app needs and nothing of the trial pages', () => {
    const chunk = (fileName: string, page: string | null, imports: string[] = [], dynamicImports: string[] = [], css: string[] = [], assets: string[] = []) => ({ type: 'chunk' as const, isEntry: !!page, fileName, facadeModuleId: page, imports, dynamicImports, viteMetadata: { importedCss: new Set(css), importedAssets: new Set(assets) } });
    const bundle = { 'app.js': chunk('app.js', '/x/index.html', ['both.js'], ['later.js'], ['app.css']), 'both.js': chunk('both.js', null, ['app.js'], [], [], ['f.woff2', 'f.woff']), 'later.js': chunk('later.js', null), 'chat.js': chunk('chat.js', '/x/trial-chat.html', ['both.js', 'models.js']), 'models.js': chunk('models.js', null) };
    expect(filesOf(bundle, '/index.html')).toEqual(['app.css', 'app.js', 'both.js', 'f.woff2', 'later.js']); expect(() => filesOf(bundle, '/none.html')).toThrow();
  });
});
