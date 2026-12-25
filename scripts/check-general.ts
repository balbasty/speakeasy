import { VOICES, clipsOf, groupsOf, pairId, plain, voicesOf, type General } from '../src/app/general/types.ts';

type Obj = Record<string, unknown>;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/, WORD = /^[A-Za-z]+$/;
const VOWELS = ['ɪ', 'iː', 'i', 'e', 'æ', 'ʌ', 'ɒ', 'ʊ', 'uː', 'ɔː', 'ɜː', 'ɑː', 'ə', 'əʊ', 'eɪ', 'aɪ', 'aʊ', 'ɔɪ', 'ɪə', 'eə', 'ʊə'];
const CONSONANTS = ['p', 'b', 't', 'd', 'k', 'ɡ', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h', 'tʃ', 'dʒ', 'm', 'n', 'ŋ', 'l', 'r', 'j', 'w'];

/** Whether only one thing differs: one sound, or an ending, or a sound at the start. */
export function isPair(a: string, b: string): boolean {
  const [x, y] = [a, b].map(s => s.replaceAll('ˈ', '').split(' ')).sort((p, q) => p.length - q.length) as [string[], string[]];
  if (x.length === y.length) return x.filter((s, i) => s !== y[i]).length === 1;
  const more = y.length - x.length;
  return x.join(' ') === y.slice(0, -more).join(' ') && ['t', 'd', 'ɪ d', 's', 'z', 'ɪ z'].includes(y.slice(-more).join(' ')) || (more === 1 && x.join(' ') === y.slice(1).join(' '));
}

/** Checks the general practice against the format in docs/PLAN.md. Returns every problem found, or none. */
export function checkGeneral(data: unknown): string[] {
  const errors: string[] = [], bad = (p: string, what: string) => { errors.push(`${p || 'general'}: ${what}`); };
  const obj = (x: unknown, p: string, fields: string[], maybe: string[] = []): Obj => {
    if (typeof x !== 'object' || x === null || Array.isArray(x)) { bad(p, 'must be an object'); return {}; }
    for (const f of fields) if (!Object.hasOwn(x, f)) bad(p, `“${f}” is missing`);
    for (const f of Object.keys(x)) if (!fields.includes(f) && !maybe.includes(f)) bad(p, `unknown field “${f}”`);
    return x as Obj;
  };
  const text = (x: unknown, p: string, most = 200): string => {
    if (typeof x !== 'string' || !x.trim()) { bad(p, 'must be text'); return ''; }
    if (x !== x.trim() || /[\u0000-\u001f\u007f<>]| {2}/.test(x)) bad(p, 'has stray spaces, line breaks or symbols');
    if (x.length > most) bad(p, `is longer than ${most} characters`);
    return x;
  };
  const list = <T>(x: unknown, p: string, least: number, most: number, read: (y: unknown, p: string) => T): T[] => {
    if (!Array.isArray(x)) { bad(p, 'must be a list'); return []; }
    if (x.length < least || x.length > most) bad(p, `has ${x.length}, but needs ${least} to ${most}`);
    return x.map((y, i) => read(y, `${p}[${i}]`));
  };
  const ids = () => { const seen = new Set<string>(); return (x: unknown, p: string) => { if (typeof x !== 'string' || !ID.test(x) || x.length > 50) return bad(p, 'needs an id of lower-case letters, digits and single hyphens'); if (seen.has(x)) bad(p, `id “${x}” is already used`); seen.add(x); }; };

  const g = obj(data, '', ['id', 'voices', 'sounds', 'words', 'sentences', 'phrases']);
  if (g.id !== 'general') bad('id', 'must be “general”');
  if (JSON.stringify(g.voices) !== JSON.stringify(VOICES)) bad('voices', `must be ${VOICES.join(', ')}`);
  const words = obj(g.words, 'words', [], typeof g.words === 'object' && g.words ? Object.keys(g.words) : []), used = new Set<string>(), files = new Set<string>();
  for (const [w, x] of Object.entries(words)) {
    const p = `words.${w}`, o = obj(x, p, ['sounds'], ['without']), sounds = text(o.sounds, p).split(' ');
    if (!WORD.test(w)) bad(p, 'must be one word of letters');
    if (files.has(w.toLowerCase())) bad(p, 'differs from another word only in its capitals'); files.add(w.toLowerCase()); // some disks could not hold both files
    for (const s of sounds) if (![...VOWELS, ...CONSONANTS].includes(s.replace(/^ˈ/, ''))) bad(p, `unknown sound “${s}”`);
    if (sounds.filter(s => VOWELS.includes(s.replace(/^ˈ/, ''))).length > 1 && sounds.filter(s => s.startsWith('ˈ')).length !== 1) bad(p, 'needs one ˈ, before its stressed syllable');
    if (o.without !== undefined && list(o.without, `${p}.without`, 1, VOICES.length - 2, y => y).some(v => !VOICES.includes(v as never))) bad(p, 'leaves out an unknown voice');
  }
  const word = (x: unknown, p: string): string => { const w = String(x); if (!Object.hasOwn(words, w)) bad(p, `“${w}” is not among the words`); used.add(w); return w; }, soundId = ids(), pairs = ids();
  list(g.sounds, 'sounds', 1, 40, (x, p) => {
    const o = obj(x, p, ['id', 'name', 'example', 'tip', 'pairs', 'say']); soundId(o.id, p); text(o.name, p, 40); text(o.example, p, 40); text(o.tip, `${p}.tip`, 260);
    const mine = list(o.pairs, `${p}.pairs`, 3, 12, (y, q) => {
      const [a = '', b = ''] = list(y, q, 2, 2, word);
      pairs(pairId([a, b]).toLowerCase(), q);
      if (errors.length) return [a, b];
      const known = words as unknown as General['words'];
      if (!isPair(known[a]!.sounds, known[b]!.sounds)) bad(q, `“${a}” and “${b}” differ in more than one sound`);
      if (voicesOf(data as General, a).filter(v => voicesOf(data as General, b).includes(v)).length < 2) bad(q, `needs two voices that say both “${a}” and “${b}”`);
      return [a, b];
    }).flat(), say = list(o.say, `${p}.say`, 6, 16, word);
    if (new Set(say).size !== say.length || say.some(w => mine.includes(w))) bad(`${p}.say`, 'has a word twice');
  });
  for (const w of Object.keys(words)) if (!used.has(w)) bad(`words.${w}`, 'is used nowhere');
  const topicId = ids(), sentenceId = ids(), purposeId = ids(), cueId = ids();
  list(g.sentences, 'sentences', 1, 20, (x, p) => {
    const o = obj(x, p, ['id', 'name', 'tip', 'items']); topicId(o.id, p); text(o.name, p, 40); text(o.tip, `${p}.tip`, 260);
    list(o.items, `${p}.items`, 3, 20, (y, q) => {
      const s = obj(y, q, ['id', 'marked']), marked = text(s.marked, q), groups = groupsOf(marked); sentenceId(s.id, q);
      if (String(s.id).endsWith('-slow')) bad(q, 'an id must not end in -slow: that is the slower recording');
      if (!groups) return bad(q, 'has marks that do not fit together');
      if (!groups.flat().some(w => w.stress === 'main')) bad(q, 'needs a {main stress}');
      if (!/^[A-Z][^[\]{}|_]*[.?!]$/.test(plain(marked))) bad(q, 'must be a whole sentence');
    });
  });
  list(g.phrases, 'phrases', 1, 20, (x, p) => {
    const o = obj(x, p, ['id', 'name', 'about', 'items']); purposeId(o.id, p); text(o.name, p, 40); text(o.about, p);
    list(o.items, `${p}.items`, 3, 20, (y, q) => {
      const c = obj(y, q, ['id', 'cue', 'task', 'ways']); cueId(c.id, q); text(c.cue, `${q}.cue`); text(c.task, `${q}.task`);
      const ways = list(c.ways, `${q}.ways`, 2, 3, (z, r) => { const w = obj(z, r, ['level', 'text']); if (w.level !== 'B1' && w.level !== 'B2') bad(r, 'level must be B1 or B2'); return text(w.text, r); });
      if (new Set(ways).size !== ways.length) bad(q, 'has the same phrase twice');
    });
  });
  return errors;
}

const MOST = 10_000_000; // bytes in all
/** Every clip needs its own MP3, and every MP3 its clip. `files` maps paths such as cues/ask-why.mp3 to what is in them. */
export function checkGeneralAudio(g: General, files: ReadonlyMap<string, Uint8Array>): string[] {
  const errors: string[] = [], wanted = new Set(clipsOf(g).map(c => `${c.id}.mp3`));
  for (const f of wanted) { const b = files.get(f); if (!b) errors.push(`audio ${f} is missing`); else if (b.length < 1500 || b.length > 60_000 || b[0] !== 0xff || (b[1]! & 0xe0) !== 0xe0) errors.push(`audio ${f} is not an MP3 file of the usual size`); }
  for (const f of files.keys()) if (!wanted.has(f)) errors.push(`audio ${f} belongs to nothing`);
  const size = [...files.values()].reduce((n, b) => n + b.length, 0);
  if (size > MOST) errors.push(`the audio is ${(size / 1e6).toFixed(1)} MB, but at most ${MOST / 1e6} is allowed`);
  return errors;
}
