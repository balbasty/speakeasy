import { readFileSync } from 'node:fs';
import { marks, plainly } from '../src/app/general/answers.ts';
import { AGAIN_VOICES, VOICES, around, clipsOf, gapsOf, groupsOf, pairId, plain, voicesOf, type General } from '../src/app/general/types.ts';

type Obj = Record<string, unknown>;
/** The sounds that the app checks, each with its words. */
const CHECKED = new Map((JSON.parse(readFileSync(new URL('../src/sounds/words.json', import.meta.url), 'utf8')) as { sounds: { id: string; strong: number | null; words: object; listen: string[] }[] }).sounds.filter(s => s.strong !== null).map(s => [s.id, Object.keys(s.words).filter(w => !s.listen.includes(w))]));
/** One sound for another, in words said alone. */
const SWAPS = Object.keys((JSON.parse(readFileSync(new URL('../src/sounds/single.json', import.meta.url), 'utf8')) as { swaps: object }).swaps);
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

  const g = obj(data, '', ['id', 'voices', 'sounds', 'words', 'slips', 'swaps', 'sentences', 'phrases', 'points', 'gaps', 'texts']);
  if (g.id !== 'general') bad('id', 'must be “general”');
  if (JSON.stringify(g.voices) !== JSON.stringify(VOICES)) bad('voices', `must be ${VOICES.join(', ')}`);
  const words = obj(g.words, 'words', [], typeof g.words === 'object' && g.words ? Object.keys(g.words) : []), used = new Set<string>(), files = new Set<string>();
  for (const [w, x] of Object.entries(words)) {
    const p = `words.${w}`, o = obj(x, p, ['sounds'], ['without', 'withoutAgain']), sounds = text(o.sounds, p).split(' ');
    if (!WORD.test(w)) bad(p, 'must be one word of letters');
    if (files.has(w.toLowerCase())) bad(p, 'differs from another word only in its capitals'); files.add(w.toLowerCase()); // some disks could not hold both files
    for (const s of sounds) if (![...VOWELS, ...CONSONANTS].includes(s.replace(/^ˈ/, ''))) bad(p, `unknown sound “${s}”`);
    if (sounds.filter(s => VOWELS.includes(s.replace(/^ˈ/, ''))).length > 1 && sounds.filter(s => s.startsWith('ˈ')).length !== 1) bad(p, 'needs one ˈ, before its stressed syllable');
    if (o.without !== undefined && list(o.without, `${p}.without`, 1, VOICES.length - 2, y => y).some(v => !VOICES.includes(v as never))) bad(p, 'leaves out an unknown voice');
    if (o.withoutAgain !== undefined && list(o.withoutAgain, `${p}.withoutAgain`, 1, AGAIN_VOICES.length - 1, y => y).some(v => !AGAIN_VOICES.includes(v as never))) bad(p, 'leaves out a voice that does not say “Say … again.”');
  }
  const word = (x: unknown, p: string): string => { const w = String(x); if (!Object.hasOwn(words, w)) bad(p, `“${w}” is not among the words`); used.add(w); return w; }, soundId = ids(), pairs = ids(), phrased = new Set<string>();
  list(g.sounds, 'sounds', 1, 40, (x, p) => {
    const o = obj(x, p, ['id', 'name', 'example', 'tip', 'pairs', 'say'], ['again']); soundId(o.id, p); text(o.name, p, 40); text(o.example, p, 40); text(o.tip, `${p}.tip`, 260);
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
    if (o.again !== undefined) for (const w of list(o.again, `${p}.again`, 6, 30, word)) { if (phrased.has(w)) bad(`${p}.again`, `“${w}” is already said in “Say … again.”`); phrased.add(w); }
  });
  for (const [w, x] of Object.entries(words)) if ((x as Obj | null)?.withoutAgain !== undefined && !phrased.has(w)) bad(`words.${w}`, 'is not said in “Say … again.”');
  for (const w of Object.keys(words)) if (!used.has(w)) bad(`words.${w}`, 'is used nowhere');
  const slips = new Set<string>();
  list(g.slips, 'slips', 1, 40, (x, p) => {
    const o = obj(x, p, ['sound', 'right', 'heard']), id = String(o.sound), here = CHECKED.get(id);
    if (!here) bad(p, `“${id}” is not a sound that the app checks`);
    if (slips.has(id)) bad(p, `“${id}” is there twice`); slips.add(id);
    if (!text(o.right, `${p}.right`, 80).includes('{word}')) bad(`${p}.right`, 'must name the {word}');
    list(o.heard, `${p}.heard`, 1, 4, y => y).forEach((y, i, all) => {
      const q = `${p}.heard[${i}]`, h = obj(y, q, ['with', 'what', 'tip'], ['as', 'like', 'words']), what = text(h.what, `${q}.what`, 90), last = i === all.length - 1; text(h.with, `${q}.with`, 50); text(h.tip, `${q}.tip`, 160);
      if (last === (h.as !== undefined)) bad(q, last ? 'is the last one, so it takes the rest and needs no “as”' : 'needs “as”: how the model writes it');
      if (h.as !== undefined) list(h.as, `${q}.as`, 1, 12, (z, r) => text(z, r, 10));
      if (what.includes('{like}') !== (h.like !== undefined)) bad(q, '“like” and {like} go together');
      if (h.like !== undefined && !WORD.test(String(h.like))) bad(`${q}.like`, 'must be one word of letters');
      for (const [w, other] of h.words === undefined ? [] : Object.entries(obj(h.words, `${q}.words`, [], Object.keys(Object(h.words))))) if (!here?.includes(w) || !WORD.test(String(other)) || w === other) bad(`${q}.words`, `“${w}” is not checked for this sound, or “${String(other)}” is no other word`);
    });
  });
  for (const id of CHECKED.keys()) if (!slips.has(id)) bad('slips', `“${id}” is missing, but the app checks it`);
  const swaps = obj(g.swaps, 'swaps', SWAPS);
  for (const [k, x] of Object.entries(swaps)) {
    const p = `swaps.${k}`, o = obj(x, p, ['right', 'with', 'what', 'tip'], ['like', 'words']), what = text(o.what, `${p}.what`, 90); text(o.with, `${p}.with`, 50); text(o.tip, `${p}.tip`, 160);
    if (!text(o.right, `${p}.right`, 80).includes('{word}')) bad(`${p}.right`, 'must name the {word}');
    if (what.includes('{like}') !== (o.like !== undefined)) bad(p, '“like” and {like} go together');
    if (o.like !== undefined && !WORD.test(String(o.like))) bad(`${p}.like`, 'must be one word of letters');
    for (const [w, other] of o.words === undefined ? [] : Object.entries(obj(o.words, `${p}.words`, [], Object.keys(Object(o.words))))) if (!Object.hasOwn(words, w) || !WORD.test(String(other)) || w === other) bad(`${p}.words`, `“${w}” is not among the words, or “${String(other)}” is no other word`);
  }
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
      const levels = (Array.isArray(c.ways) ? c.ways : []).map(w => String((w as Obj | null)?.level));
      if (levels.join() !== levels.toSorted().join()) bad(`${q}.ways`, 'the easiest must come first');
      if (new Set(ways).size !== ways.length) bad(q, 'has the same phrase twice');
    });
  });
  const pointId = ids(), gapId = ids(), textTopic = ids(), textId = ids(), asks: { p: string; right: string; wrong: string[] }[] = [];
  const ask = (o: Obj, p: string) => {
    const right = text(o.right, `${p}.right`, 110), wrong = list(o.wrong, `${p}.wrong`, 2, 2, (y, q) => { const [a = '', why = ''] = list(y, q, 2, 2, (z, r) => text(z, r, 180)); if (why && !/[.?!”]$/.test(why)) bad(q, 'needs a whole sentence that says why'); return a; });
    if (new Set([right, ...wrong].map(plainly)).size !== wrong.length + 1) bad(p, 'has the same choice twice');
    asks.push({ p, right, wrong });
  };
  list(g.points, 'points', 1, 100, (x, p) => {
    const o = obj(x, p, ['id', 'name', 'kind', 'text', 'point', 'next']); pointId(o.id, p); text(o.name, p, 40); text(o.text, `${p}.text`, 260);
    if (o.kind !== 'situation' && o.kind !== 'opinion') bad(p, 'kind must be situation or opinion');
    for (const k of ['point', 'next']) ask(obj(o[k], `${p}.${k}`, ['right', 'wrong']), `${p}.${k}`);
  });
  const gap = (o: Obj, p: string) => {
    const t = text(o.text, `${p}.text`), right = gapsOf(t), many = right.length; text(o.about, `${p}.about`);
    if (many < 1 || many > 2 || /[[\]]/.test(around(t).join(''))) return bad(p, 'needs one or two [missing pieces]');
    if (right.some(r => !plainly(r) || r.length > 30)) bad(p, 'has a missing piece that cannot be typed');
    const also = o.also === undefined ? undefined : list(o.also, `${p}.also`, 1, many, (y, q) => list(y, q, 0, 10, (z, r) => text(z, r, 40)));
    for (const w of list(o.wrong, `${p}.wrong`, 2, 3, (y, q) => list(y, q, many, many, (z, r) => text(z, r, 40)))) if (marks(also ? { also } : {}, right, w).every(Boolean)) bad(p, `the choice “${w.join(' … ')}” is right`);
  };
  list(g.gaps, 'gaps', 1, 100, (x, p) => { const o = obj(x, p, ['id', 'text', 'wrong', 'about'], ['also']); gapId(o.id, p); gap(o, p); });
  list(g.texts, 'texts', 1, 20, (x, p) => {
    const t = obj(x, p, ['id', 'name', 'about', 'items']); textTopic(t.id, p); text(t.name, p, 40); text(t.about, p);
    list(t.items, `${p}.items`, 3, 20, (y, q) => {
      const type = (y as Obj | null)?.type, o = type === 'order' ? obj(y, q, ['id', 'type', 'situation', 'start', 'parts', 'about']) : type === 'write' ? obj(y, q, ['id', 'type', 'text', 'hint', 'wrong', 'about'], ['also']) : obj(y, q, ['id', 'type', 'text', 'right', 'wrong'], ['situation']);
      textId(o.id, q); if (o.situation !== undefined) text(o.situation, `${q}.situation`);
      if (type === 'order') { text(o.start, q); text(o.about, q); const parts = list(o.parts, `${q}.parts`, 3, 7, (z, r) => text(z, r, 40)); if (!/[.?!]$/.test(parts.at(-1) ?? '')) bad(q, 'the last part needs the end of the sentence'); }
      else if (type === 'write') { gap(o, q); text(o.hint, q, 60); }
      else if (type === 'choose') { if (text(o.text, q).split('___').length > 2) bad(q, 'has more than one gap'); ask(o, q); }
      else bad(q, 'type must be choose, order or write');
    });
  });
  // Whoever always takes the longest or the shortest choice must not do well, in any of the three groups.
  for (const [name, some] of [['point', asks.filter(a => a.p.endsWith('.point'))], ['next', asks.filter(a => a.p.endsWith('.next'))], ['texts', asks.filter(a => a.p.startsWith('texts'))]] as const) if (some.length >= 20) for (const [end, sign] of [['longest', 1], ['shortest', -1]] as const) {
    const many = some.filter(a => a.wrong.every(w => (a.right.length - w.length) * sign > 0)).length;
    if (many > some.length * 0.4) bad(name, `the right choice is the ${end} in ${many} of ${some.length}; at most 40% is allowed`);
  }
  for (const p of slipped(g.points)) bad(p, 'the choices do not fit the text: they share more words with another one');
  return errors;
}
/** Choices that have slipped to another text would all be well formed. But choices and reasons repeat the words of their own text, so each set must be closest to that one. */
function slipped(points: unknown): string[] {
  const list = (Array.isArray(points) ? points : []).filter((p): p is Obj => !!p && typeof p === 'object');
  const words = (x: unknown) => new Set((JSON.stringify(x ?? '').toLowerCase().replace(/[’']\w+/g, '').match(/[a-z]{3,}/g) ?? []).map(w => w.replace(/(ing|ed|es|s)$/, '').slice(0, 6)));
  const own = list.map(p => words([p.name, p.text])), rare = (w: string) => 1 / own.filter(o => o.has(w)).length;
  return list.flatMap((p, i) => (['point', 'next'] as const).flatMap(k => {
    const o = p[k] as Obj | null, here = [...words([o?.right, o?.wrong])], score = own.map(t => here.filter(w => t.has(w)).reduce((n, w) => n + rare(w), 0));
    return score.some((x, j) => j !== i && x >= score[i]!) ? [`points[${i}].${k}`] : [];
  }));
}

const MOST = 14_000_000; // bytes in all
/** Every clip needs its own MP3, and every MP3 its clip. `files` maps paths such as cues/ask-why.mp3 to what is in them. */
export function checkGeneralAudio(g: General, files: ReadonlyMap<string, Uint8Array>): string[] {
  const errors: string[] = [], wanted = new Set(clipsOf(g).map(c => `${c.id}.mp3`));
  for (const f of wanted) { const b = files.get(f); if (!b) errors.push(`audio ${f} is missing`); else if (b.length < 1500 || b.length > 90_000 || b[0] !== 0xff || (b[1]! & 0xe0) !== 0xe0) errors.push(`audio ${f} is not an MP3 file of the usual size`); }
  for (const f of files.keys()) if (!wanted.has(f)) errors.push(`audio ${f} belongs to nothing`);
  const size = [...files.values()].reduce((n, b) => n + b.length, 0);
  if (size > MOST) errors.push(`the audio is ${(size / 1e6).toFixed(1)} MB, but at most ${MOST / 1e6} is allowed`);
  return errors;
}
