import readerUrl from './reader.ts?worker&url';
import espeakUrl from './espeak.wasm?url';
import { ModelWorker } from '../../running.ts';
import type { Person } from './people.ts';
import type { Load, Sound, Work } from './reader.ts';

/** How long one sentence may take. The longest that the checks let through takes some seconds on a slow computer. */
const LIMIT = 30_000;
/** Piper, ready to read. The page and the tests know only this, so another way to read can take its place. */
export interface Reader { say(sentence: string, person: Person): Promise<Sound> }
export class Piper extends ModelWorker<Load, Work, Sound> implements Reader {
  constructor(save: boolean, onProgress: (done: number | 'starting') => void) { super(readerUrl, { espeak: new URL(espeakUrl, document.baseURI).href, save }, onProgress); }
  async say(sentence: string, { speaker, pace }: Person) { return (await this.send({ sentence, speaker, pace }, LIMIT)).answer; }
}
