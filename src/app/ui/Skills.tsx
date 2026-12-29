import type { Skill } from '../../config.ts';
import { upper, Icon } from './bits.tsx';

const SIGN = { speaking: 'practise', listening: 'headphones', reading: 'book', writing: 'pen' } as const;
/** Skills as tags. Each has one colour wherever it is, and a sign and its name, so nobody needs the colour. `gone`: those that the app does not have yet. */
export const Skills = ({ of, gone = [] }: { of: readonly Skill[]; gone?: readonly Skill[] }) => <span class="skills">{of.map(s => <span key={s} class={gone.includes(s) ? 'skill gone' : `skill skill-${s}`}><Icon name={SIGN[s]} size={15} /><span>{upper(s)}{gone.includes(s) && <span class="sr"> (not here yet)</span>}</span> </span>)}</span>;
