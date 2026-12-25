/** Runs one of the two models, or both on one engine. Stopping the worker gives back all of its memory. */
import { RATE } from '../audio.ts';
import { EXAMINER_CACHE } from '../config.ts';
import { modelFiles } from '../files.ts';
import { library } from '../library.ts';
import type { Files } from '../library.ts';
import { at, failed } from '../reporting.ts';
import { partPath, sizeOf, sourceOf } from './models.ts';
import type { Role, Source, Speech } from './models.ts';
import { pieces } from './pieces.ts';

export type Work = { audio: Int16Array<ArrayBuffer> } | { texts: string[] };
export type Answer = string | Float32Array[];
type Run = (work: Work) => Promise<Answer>;

async function hear(source: Source, site: string, files: Files, threads: number): Promise<Run> {
  const { repo, revision } = source, options = { revision };
  const { AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer } = await library(source, 'wasm', site, files, threads, EXAMINER_CACHE);
  const processor = await AutoProcessor.from_pretrained(repo, options), tokenizer = await AutoTokenizer.from_pretrained(repo, options);
  const network = await AutoModelForSpeechSeq2Seq.from_pretrained(repo, { ...options, device: 'wasm', dtype: 'q8' });
  return async work => {
    if (!('audio' in work)) throw new Error('This model needs a recording.');
    const heard: string[] = [];
    for (const [from, to] of pieces(work.audio)) {
      const piece = Float32Array.from(work.audio.subarray(from, to), x => x / 32768);
      const output = await network.generate({ ...await processor(piece), max_new_tokens: Math.ceil(((to - from) / RATE) * 7) + 8 } as never); // people say fewer than seven tokens a second
      heard.push((tokenizer.batch_decode(output as never, { skip_special_tokens: true })[0] ?? '').trim());
    }
    return heard.filter(Boolean).join(' ');
  };
}

async function match(source: Source, site: string, files: Files, threads: number): Promise<Run> {
  const { repo, revision } = source;
  const { pipeline } = await library(source, 'wasm', site, files, threads, EXAMINER_CACHE);
  const read = await pipeline('feature-extraction', repo, { revision, device: 'wasm', dtype: 'q8' });
  return async work => {
    if (!('texts' in work)) throw new Error('This model needs sentences.');
    const out: Float32Array[] = [];
    for (const text of work.texts) out.push(Float32Array.from((await read(`query: ${text}`, { pooling: 'mean', normalize: true })).data as Float32Array)); // one at a time: together, their lengths would change the result
    return out;
  };
}

const START = { hear, match };
/** The first run is slower, so it counts as loading. */
const FIRST: Record<Role, () => Work> = { hear: () => ({ audio: new Int16Array(RATE).map((_, i) => Math.sin(i / 10) * 3000) }), match: () => ({ texts: ['Hello.'] }) };
const runs: Partial<Record<Role, Run>> = {};
addEventListener('message', async ({ data }: MessageEvent<{ type: 'load'; roles: Role[]; speech: Speech; site: string; threads: number } | ({ type: 'run'; id: number } & Work)>) => {
  try {
    const begun = performance.now();
    if (data.type === 'load') {
      const { roles, speech, site, threads } = data;
      let shown = 0, before = 0, downloaded = 0, startMs = 0;
      for (const role of roles) { // one after the other, so that the files of only one are in memory
        at('download', role);
        const source = sourceOf(role, speech), model = await modelFiles(source, source.files, done => { if (before + done - shown > 5e5) { shown = before + done; postMessage({ type: 'progress', done: shown }); } }, { cache: EXAMINER_CACHE, partUrl: hash => site + partPath(hash) });
        before += sizeOf(role, speech); downloaded += model.downloaded;
        if (role === roles.at(-1)) postMessage({ type: 'starting' });
        const starting = performance.now();
        runs[role] = await START[role](source, site, model.files, threads);
        model.files.clear();
        at('first');
        await runs[role](FIRST[role]());
        startMs += performance.now() - starting;
      }
      postMessage({ type: 'ready', loadMs: performance.now() - begun, startMs, downloaded });
    } else {
      at('run', 'audio' in data ? 'hear' : 'match');
      const answer = await runs['audio' in data ? 'hear' : 'match']!(data);
      postMessage({ type: 'answer', id: data.id, ms: performance.now() - begun, answer });
    }
  } catch (e) {
    failed(e, data.type === 'run' ? data.id : undefined);
  }
});
