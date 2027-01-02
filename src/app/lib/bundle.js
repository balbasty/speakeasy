// Many small sounds in one file, because Cloudflare refuses a site with too many files. The page and the service worker both read such files with this: scripts/worker.ts
// puts it into the worker. So it imports nothing. scripts/bundles.ts makes the files.

/** The group of a line, by how its id begins. With `songs` among the families, all of `songs-3-ask`, `songs-3-back` and `songs-intro` are one group. With `songs-`, each item is, here `songs-3`, and `songs-intro` belongs to none: ''. */
export const groupOf = (id, families) => { const [family, item, more] = id.split('-'); return families.includes(family) ? family : more && families.includes(`${family}-`) ? `${family}-${item}` : ''; };
/** Where the sounds of a group are. `mark` changes with the sounds and with the groups, so an old copy is never taken for a new one. */
export const bundleAt = (exam, person, mark, group) => `audio/people/${person}/${exam}/${mark}/${group || 'other'}.bin`;
/**
 * Cuts a bundle while it arrives: call it with each piece of the file. `found` gets each sound as soon as it is whole. Its first line says what it holds: [[id, bytes], …].
 * Throws if that line makes no sense. What a file that is cut short does not have is never found.
 */
export function cutter(found) {
  let list = null, rest = new Uint8Array(0);
  return bytes => {
    const all = new Uint8Array(rest.length + bytes.length); all.set(rest); all.set(bytes, rest.length); rest = all;
    if (!list) { const end = rest.indexOf(10); if (end < 0) return; list = JSON.parse(new TextDecoder().decode(rest.subarray(0, end))); rest = rest.subarray(end + 1); }
    for (; list.length && rest.length >= list[0][1]; rest = rest.subarray(list.shift()[1])) found(list[0][0], rest.slice(0, list[0][1]));
  };
}
