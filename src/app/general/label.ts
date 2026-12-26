import type { Bare } from './choose.ts';
import { filled, plain } from './types.ts';

/** What a list shows for one exercise. */
export function labelOf(x: Bare): string {
  switch (x.kind) {
    case 'hear': return x.pair.join(', ');
    case 'say': return x.word;
    case 'sentence': return plain(x.sentence.marked);
    case 'phrase': return `“${x.cue.cue}”`;
    case 'point': return x.point.name;
    case 'gap': return filled(x.gap.text);
    case 'text': return x.of.type === 'order' ? [x.of.start, ...x.of.parts].join(' ') : x.of.type === 'write' ? filled(x.of.text) : x.of.text.includes('___') ? x.of.text.replace('___', x.of.right) : `${x.of.situation} ${x.of.text}`;
  }
}
const DO = { hear: 'Hear', say: 'Say', sentence: 'Say', phrase: 'Answer', point: 'Understand', gap: 'Hear the words', text: 'Read' } as const;
export const taskOf = (x: Bare) => `${DO[x.kind]}: ${labelOf(x)}`;
