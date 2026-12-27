/** What the two models do once the library has their files. The trial's worker and the examiner's closed worker share it, so they hear and compare in the same way. */
import type * as Transformers from '@huggingface/transformers';
import { RATE } from '../audio.ts';
import type { Role, Source } from './models.ts';
import { pieces } from './pieces.ts';

export type Work = { audio: Int16Array<ArrayBuffer> } | { texts: string[] };
export type Answer = string | Float32Array[];
export type Run = (work: Work) => Promise<Answer>;
type Library = Pick<typeof Transformers, 'AutoModelForSpeechSeq2Seq' | 'AutoProcessor' | 'AutoTokenizer' | 'pipeline'>;

async function hear({ AutoModelForSpeechSeq2Seq, AutoProcessor, AutoTokenizer }: Library, { repo, revision }: Source): Promise<Run> {
  const options = { revision };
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

async function match({ pipeline }: Library, { repo, revision }: Source): Promise<Run> {
  const read = await pipeline('feature-extraction', repo, { revision, device: 'wasm', dtype: 'q8' });
  return async work => {
    if (!('texts' in work)) throw new Error('This model needs sentences.');
    const out: Float32Array[] = [];
    for (const text of work.texts) out.push(Float32Array.from((await read(`query: ${text}`, { pooling: 'mean', normalize: true })).data as Float32Array)); // one at a time: together, their lengths would change the result
    return out;
  };
}

export const START = { hear, match };
/** The first run is slower, so it counts as loading. */
export const FIRST: Record<Role, () => Work> = { hear: () => ({ audio: new Int16Array(RATE).map((_, i) => Math.sin(i / 10) * 3000) }), match: () => ({ texts: ['Hello.'] }) };
