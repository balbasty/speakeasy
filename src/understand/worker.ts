/** Runs one of the two models, or both on one engine. Stopping the worker gives back all of its memory. */
import { EXAMINER_CACHE } from '../config.ts';
import { modelFiles } from '../files.ts';
import { library } from '../library.ts';
import { at, failed } from '../reporting.ts';
import { partPath, sizeOf, sourceOf } from './models.ts';
import type { Role, Speech } from './models.ts';
import { FIRST, START } from './runs.ts';
import type { Run, Work } from './runs.ts';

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
        runs[role] = await START[role](await library(source, site, model.files, threads, EXAMINER_CACHE), source);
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
