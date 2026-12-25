/** Runs one of the two models. Each has its own worker, so stopping the worker gives back all of its memory. */
import { RATE } from '../audio.ts';
import { modelFiles } from '../files.ts';
import { library } from '../library.ts';
import type { Files } from '../library.ts';
import { CACHE, partPath, SOURCES } from './models.ts';
import type { Role } from './models.ts';
import { pieces } from './pieces.ts';

export type Work = { audio: Int16Array<ArrayBuffer> } | { texts: string[] };
export type Answer = string | Float32Array[];
type Run = (work: Work) => Promise<Answer>;

async function hear(site: string, files: Files): Promise<Run> {
  const { repo, revision } = SOURCES.hear, options = { revision };
  const { AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer } = await library(SOURCES.hear, 'wasm', site, files, CACHE);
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

async function match(site: string, files: Files): Promise<Run> {
  const { repo, revision } = SOURCES.match;
  const { pipeline } = await library(SOURCES.match, 'wasm', site, files, CACHE);
  const read = await pipeline('feature-extraction', repo, { revision, device: 'wasm', dtype: 'q8' });
  return async work => {
    if (!('texts' in work)) throw new Error('This model needs sentences.');
    const out: Float32Array[] = [];
    for (const text of work.texts) out.push(Float32Array.from((await read(`query: ${text}`, { pooling: 'mean', normalize: true })).data as Float32Array)); // one at a time: together, their lengths would change the result
    return out;
  };
}

let run: Run | undefined;
addEventListener('message', async ({ data }: MessageEvent<{ type: 'load'; role: Role; site: string } | ({ type: 'run'; id: number } & Work)>) => {
  try {
    const begun = performance.now();
    if (data.type === 'load') {
      const { role, site } = data;
      let shown = 0;
      const { files, downloaded } = await modelFiles(SOURCES[role], SOURCES[role].files, done => { if (done - shown > 5e5) { shown = done; postMessage({ type: 'progress', done }); } }, { cache: CACHE, partUrl: hash => site + partPath(hash) });
      postMessage({ type: 'starting' });
      const starting = performance.now();
      run = await (role === 'hear' ? hear : match)(site, files);
      files.clear();
      await run(role === 'hear' ? { audio: new Int16Array(RATE).map((_, i) => Math.sin(i / 10) * 3000) } : { texts: ['Hello.'] }); // the first run is slower, so it counts as loading
      postMessage({ type: 'ready', loadMs: performance.now() - begun, startMs: performance.now() - starting, downloaded });
    } else {
      const answer = await run!(data);
      postMessage({ type: 'answer', id: data.id, ms: performance.now() - begun, answer });
    }
  } catch (e) {
    postMessage({ type: 'error', ...(data.type === 'run' && { id: data.id }), message: e instanceof Error ? e.message : String(e) });
  }
});
