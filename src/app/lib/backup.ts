import { MAX_FILE, NewerVersionError, StateError, dayKey, parseState, upToNow, type State } from './state.ts';
import { store } from './store.ts';

const APP = 'speakeasy-progress', NOT_OURS = 'That is not a progress file from this app.';
/** `labels` are only for the copy in Google Drive: see src/app/sync/copy.ts. */
export const exportState = (state: State, labels?: { copies: readonly string[]; topics: readonly string[] }) => JSON.stringify({ app: APP, format: 1, exportedAt: new Date().toISOString(), ...labels, state });

export const openFile = (text: string, now = Date.now()): State => upToNow(readFile(text).state, now);
/** Reads a progress file as it is. Everything in it is treated as hostile until parseState has rebuilt it. */
export function readFile(text: string): { state: State; copies: unknown; topics: unknown } {
  if (text.length > MAX_FILE) throw new StateError('That file is too large to be a progress file.');
  let file: Record<string, unknown>;
  try { file = JSON.parse(text); } catch { throw new StateError(NOT_OURS); }
  if (typeof file !== 'object' || file === null || file.app !== APP) throw new StateError(NOT_OURS);
  if (file.format !== 1 || file.sealed !== undefined) throw new NewerVersionError('This file was made by a newer version of the app. Reload the page to update, then try again.');
  return { state: parseState(file.state), copies: file.copies, topics: file.topics };
}

/** Saves progress to a file on this device. */
export function saveCopy(): void {
  const url = URL.createObjectURL(new Blob([exportState(store.state)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `speakeasy-progress-${dayKey()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  store.update(s => ({ ...s, backupAt: Date.now() }));
}
