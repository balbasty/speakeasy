/**
 * Runs one large model with LiteRT-LM on the graphics chip. Stopping the worker gives back all of its memory.
 * It is a classic worker: in a module worker the engine would need `eval`, which this site does not allow.
 */
import { Engine, loadLiteRtLm, SamplerType } from '@litert-lm/core';
import type { Conversation } from '@litert-lm/core';
import { matches } from '../files.ts';
import { describe } from '../errors.ts';
import type { FileCheck } from '../models.ts';
import type { Made, Said } from './engine.ts';
import { SOURCES } from './models.ts';
import type { Chat } from './models.ts';
import { asStream, checkedParts, world } from './weights.ts';

export type Work = { open: { system: string; talk: readonly Said[] } } | { turn: string };
export type Answer = Made | null;
/** Our own copies of the engine, listed by the build. */
declare const __CHAT_ENGINE__: Record<'fast' | 'plain' | 'older', { js: string; wasm: string[]; check: [number, string] }>;

/** The engine comes in versions for newer and older browsers. This is the choice its own loader makes, but the two versions for older browsers are one here. */
async function version() {
  if (!('Suspending' in WebAssembly)) return __CHAT_ENGINE__.older;
  const relaxed = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11]);
  return WebAssembly.validate(relaxed) ? __CHAT_ENGINE__.fast : __CHAT_ENGINE__.plain;
}
/** Starts the engine from its parts, joined and checked. */
async function startEngine(site: string) {
  const { js, wasm, check } = await version();
  const parts = await Promise.all(wasm.map(async name => {
    const response = await fetch(`${site}engine/${name}`);
    if (!response.ok) throw new Error(`The engine could not be loaded (${response.status}).`);
    return response.arrayBuffer();
  }));
  const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
  if (!await matches(bytes, check as FileCheck)) throw new Error('The engine file is not the expected one, so it was not used.');
  await new Promise<void>((resolve, reject) => {
    // The engine's documented way to start from bytes that the page already has.
    const instantiateWasm = (imports: WebAssembly.Imports, done: (i: WebAssembly.Instance, m: WebAssembly.Module) => void) => { WebAssembly.instantiate(bytes, imports).then(r => done(r.instance, r.module), reject); return {}; };
    Object.assign(self, { Module: { instantiateWasm } });
    loadLiteRtLm(`${site}engine/${js}`).then(() => resolve(), reject);
  });
}

const LONGEST = 80; // tokens in one reply; a good one has about 25
const ROOM = 4096; // tokens in one talk, with the instructions. More takes more memory
let engine: Engine | null = null, talk: Conversation | null = null;

async function open({ system, talk: said }: { system: string; talk: readonly Said[] }) {
  const old = talk;
  talk = null;
  await old?.close(); // nothing of an earlier talk is left
  talk = await engine!.createConversation({
    systemMessage: system, prefillPrefaceOnInit: true, thinkingConfig: { enableThinking: false }, sessionConfig: { maxOutputTokens: LONGEST },
    samplerConfig: { type: SamplerType.TOP_P, k: 40, p: 0.9, temperature: 0.5 }, // all four: with only two given, version 0.21.0 chose a word that does not exist
    ...(said.length && { initialMessages: said.map(s => ({ role: s.who === 'you' ? 'user' : 'assistant', content: s.text })) }),
  });
}
async function reply(turn: string, onWords: (soFar: string) => void): Promise<Made> {
  if (!talk) throw new Error('There is no talk to go on with.');
  const from = performance.now(), mine = talk;
  let text = '', firstMs = 0;
  for await (const { content } of mine.sendMessageStream(turn) as unknown as AsyncIterable<{ content?: string | { type: string; text?: string }[] }>) {
    const more = typeof content === 'string' ? content : (content ?? []).map(c => (c.type === 'text' ? c.text ?? '' : '')).join('');
    if (!more) continue;
    if (!text) firstMs = performance.now() - from;
    onWords(text += more);
  }
  const allMs = performance.now() - from, info = await mine.getBenchmarkInfo().catch(() => null);
  return { text, speed: { firstMs: firstMs || allMs, allMs, ...(info && { tokens: info.lastDecodeTokenCount, perSecond: info.lastDecodeTokensPerSecond }) } };
}

/** The first run is slower, so it counts as loading. */
async function load(chat: Chat, site: string, save: boolean) {
  const begun = performance.now(), source = SOURCES[chat], [size] = source.check;
  let done = 0, downloaded = 0, starting = 0;
  const parts = checkedParts(source, await world(), {
    save: save ? 'may' : 'no',
    onBytes: (n, from) => { done += n; if (from === 'network') downloaded += n; postMessage({ type: 'progress', done }); if (done === size) { starting = performance.now(); postMessage({ type: 'starting' }); } },
  });
  if (!navigator.gpu) throw new Error('This browser does not let the page use the graphics chip here.');
  await startEngine(site);
  engine = await Engine.create({ model: asStream(parts), maxNumTokens: ROOM, benchmarkEnabled: true });
  await open({ system: 'You answer in one short sentence.', talk: [] });
  await reply('Hello.', () => {});
  postMessage({ type: 'ready', loadMs: performance.now() - begun, startMs: performance.now() - (starting || begun), downloaded });
}

addEventListener('message', async ({ data }: MessageEvent<{ type: 'load'; chat: Chat; site: string; save: boolean } | ({ type: 'run'; id: number } & Work)>) => {
  const begun = performance.now();
  try {
    if (data.type === 'load') return await load(data.chat, data.site, data.save);
    const answer: Answer = 'open' in data ? (await open(data.open), null) : await reply(data.turn, text => postMessage({ type: 'some', id: data.id, text }));
    postMessage({ type: 'answer', id: data.id, ms: performance.now() - begun, answer });
  } catch (e) {
    postMessage({ type: 'error', ...(data.type === 'run' && { id: data.id }), message: describe(e) });
  }
});
