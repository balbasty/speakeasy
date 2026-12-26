import { MAX_FILE, isBlank, type State } from '../lib/state.ts';
import { openCopy, sharedText } from './copy.ts';
import { DriveError, type Drive } from './drive.ts';

/** Progress in the copy in Drive, in one that was set aside, or in the earlier versions that Drive still has of them. Only reads: nothing is merged or written. */
export interface Version { at: number; state: State }
export interface Search { versions: Version[]; /** How many could not be read. */ skipped: number }
const NEWEST = 40;

export async function findEarlier(drive: Drive): Promise<Search> {
  const wanted: { read: () => Promise<string>; at: number; size: number; sum: string }[] = [];
  for (const f of await drive.list(true)) {
    wanted.push({ read: () => drive.read(f.id), at: Date.parse(f.changed ?? f.created) || 0, size: f.size, sum: f.sum });
    try { for (const r of await drive.revisions(f.id)) wanted.push({ read: () => drive.readRevision(f.id, r.id), at: r.at, size: r.size, sum: r.sum }); } catch (e) { if (!(e instanceof DriveError) || !['gone', 'other'].includes(e.kind)) throw e; } // the file itself is still worth reading
  }
  const sums = new Set<string>(), texts = new Set<string>(), versions: Version[] = [];
  let skipped = 0;
  for (const w of wanted.sort((a, b) => b.at - a.at).filter(w => !w.sum || (!sums.has(w.sum) && sums.add(w.sum))).slice(0, NEWEST)) try {
    if (w.size > MAX_FILE) throw new DriveError('large');
    const { state } = openCopy(await w.read()), text = sharedText({ ...state, resetAt: 0, exam: null, examAt: 0, createdAt: 0, exams: Object.fromEntries(Object.entries(state.exams).map(([id, e]) => [id, { ...e, dateAt: 0 }])) });
    if (!isBlank(state) && !texts.has(text)) { texts.add(text); versions.push({ at: w.at, state }); }
  } catch (e) {
    if (e instanceof DriveError ? ['signed-out', 'offline', 'busy'].includes(e.kind) : e instanceof DOMException) throw e;
    skipped++; // damaged, or from a newer version of the app
  }
  return { versions, skipped };
}
