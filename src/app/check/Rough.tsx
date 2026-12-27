import { levelIn } from './asked.ts';

/** The label of everything about a word or a sound that the model often gets wrong. */
export const Rough = () => <span class="level">Experimental</span>;
/** One honest sentence about some words, if the check is not reliable for all of them. */
export function RoughNote({ words }: { words: readonly string[] }) {
  const levels = words.map(levelIn), rough = levels.filter(l => l !== 'reliable').length, weak = levels.filter(l => l === 'weak').length;
  return !rough ? null : <><Rough /> The app is {weak * 2 > levels.length ? 'often' : 'sometimes'} wrong about {rough === levels.length ? 'these words' : 'some of these words'}. Trust your ear more.</>;
}
