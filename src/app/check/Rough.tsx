import { experimentalIn } from '../../check/sounds.ts';

/** The label of everything about a sound that the model often gets wrong. */
export const Rough = () => <span class="level">Experimental</span>;
/** Which of the sounds in these words those are. Some of a topic may be reliable and others not. */
export const roughOf = (words: readonly string[]) => [...new Set(words.flatMap(w => experimentalIn(w)?.name ?? []))];
export function RoughNote({ words, mixed = false }: { words: readonly string[]; /** The topic has other sounds too, so say which. */ mixed?: boolean }) {
  const names = roughOf(words), which = names.join(', and ');
  return <>{mixed ? <>{which[0]!.toUpperCase() + which.slice(1)}: the model often gets this sound wrong.</> : `The model often gets ${names.length > 1 ? 'these sounds' : 'this sound'} wrong.`} Trust your ear more than this.</>;
}
