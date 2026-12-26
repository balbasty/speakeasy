import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkGeneral, checkGeneralAudio } from '../scripts/check-general.ts';
import { sayAgain, spokenClips } from '../scripts/general-clips.ts';
import { dueOf, everything, finish, inSounds, opening, reviewRound, sayRound, type SayItem } from '../src/app/general/choose.ts';
import { general } from '../src/app/general/content.ts';
import { labelOf } from '../src/app/general/label.ts';
import type { Memory } from '../src/app/general/schedule.ts';
import { againText, againVoicesOf, clipsOf, isAgain, wordsOf } from '../src/app/general/types.ts';
import { addResult, newState, parseState } from '../src/app/lib/state.ts';

const dice = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const known = everything(general), clips = clipsOf(general), phrases = clips.filter(c => c.kind === 'again'), withPhrases = general.sounds.filter(t => t.again), say = (xs: unknown) => xs as SayItem[];
const due = (word: string, at = 1): Memory => ({ id: `say/${word}`, at, times: 1, missed: 1, step: 1, due: at });

describe('“Say … again.”', () => {
  it('has 164 words, each said by one voice or two', () => {
    const words = withPhrases.flatMap(t => t.again!); expect(words).toHaveLength(164); expect(new Set(words).size).toBe(164);
    for (const w of words) { expect(againVoicesOf(general, w).length, w).toBeGreaterThan(0); expect(phrases.filter(c => c.text === againText(w))).toHaveLength(againVoicesOf(general, w).length); }
  });
  it('makes no clip of a word alone when it is only said in a phrase', () => { const alone = clips.filter(c => c.kind === 'word').map(c => c.text); expect(alone).not.toContain('kitchen'); expect(alone).toContain('fish'); expect(alone).toContain('ship'); });
  it('comes after a few words alone, ten in a round, each once', () => {
    for (const t of withPhrases) for (let s = 1; s < 15; s++) {
      const round = say(sayRound(general, t, [], 0, dice(s))), from = round.findIndex(x => x.again); expect(round, t.id).toHaveLength(10); expect(new Set(round.map(x => x.id)).size).toBe(10); expect(from).toBe(3); expect(round.slice(from).every(x => x.again)).toBe(true);
      round.forEach(x => { expect(wordsOf(t)).toContain(x.word); expect(opening(x)).toBe(`${x.again ? 'again' : 'words'}/${x.voice}/${x.word}`); });
    }
  });
  it('leaves the other topics as they were, but a word is always practised in one way', () => {
    const topic = general.sounds.find(t => !t.again)!; expect(say(sayRound(general, topic, [], 0, dice())).map(x => x.again)).toEqual(say(sayRound(general, topic, [], 0, dice())).map(x => isAgain(general, x.word)));
    for (const t of general.sounds) for (const x of inSounds(general)(t)) if (x.kind === 'say') expect(x.again).toBe(isAgain(general, x.word));
  });
  it('comes back in the round and in Review, also when it was noted before there were phrases', () => {
    const topic = withPhrases[0]!, memories = ['fish', 'kitchen', 'ship'].map(w => due(w)), round = say(sayRound(general, topic, memories, 5, dice())); for (const w of ['fish', 'kitchen', 'ship']) expect(round.map(x => x.word)).toContain(w);
    const saved = parseState({ ...newState(1), general: memories }); expect(dueOf(known, saved.general, 5)).toHaveLength(3); const review = say(reviewRound(general, known, saved.general, 5, dice())); expect(Object.fromEntries(review.map(x => [x.word, x.again]))).toEqual({ fish: true, kitchen: true, ship: false });
    expect(parseState(addResult(newState(1), 'say/kitchen', false, 5)).v).toBe(5); expect(labelOf(known.get('say/kitchen')!)).toBe('kitchen');
  });
  it('changes the voice when a word has both', () => { const items = say(finish(general, ['fish', 'milk', 'give', 'six'].map(w => known.get(`say/${w}`)!), dice())); items.forEach((x, i) => { if (i && againVoicesOf(general, x.word).length > 1) expect(x.voice).not.toBe(items[i - 1]!.voice); }); });
  it('is made from the sounds, not from the spelling', () => { expect(sayAgain('r iː d')).toBe('sˈA ɹˈiːd əɡˈɛn.'); const settings = JSON.parse(readFileSync(new URL('../scripts/audio-general.json', import.meta.url), 'utf8')); for (const c of spokenClips(general, settings)) if (c.kind === 'again') { expect(c.input).toBeUndefined(); expect(c.phonemes).toMatch(/^sˈA .+ əɡˈɛn[.!]$/); } });

  const file = () => JSON.parse(readFileSync(new URL('../content/general.json', import.meta.url), 'utf8'));
  it.each<[string, (g: any) => void, RegExp]>([
    ['an unknown word', g => { g.sounds[0].again[0] = 'zoo'; }, /not among the words/], ['a word twice', g => { g.sounds[0].again[0] = g.sounds[0].again[1]; }, /already said/], ['a word of another topic', g => { g.sounds[0].again[0] = 'house'; }, /already said/], ['too few words', g => { g.sounds[0].again.length = 2; }, /needs 6 to 30/],
    ['no voice left', g => { g.words.fish.withoutAgain = ['emma', 'lewis']; }, /needs 1 to 1/], ['another voice', g => { g.words.fish.withoutAgain = ['fable']; }, /does not say/], ['a voice left out of nothing', g => { g.words.ship.withoutAgain = ['emma']; }, /is not said in/],
  ])('is refused with %s', (_, change, says) => { const g = file(); change(g); expect(checkGeneral(g).join('\n')).toMatch(says); });
  it('needs a sound for every phrase, and a voice that is left out has none', () => { const mp3 = new Uint8Array(2000).fill(255), all = new Map(clips.map(c => [`${c.id}.mp3`, mp3])); all.delete(`${phrases[0]!.id}.mp3`); expect(checkGeneralAudio(general, all)).toEqual([`audio ${phrases[0]!.id}.mp3 is missing`]); const g = file(); g.words.fish.withoutAgain = ['emma']; expect(clipsOf(g).map(c => c.id)).not.toContain('again/emma/fish'); expect(clipsOf(g).map(c => c.id)).toContain('again/lewis/fish'); });
});
