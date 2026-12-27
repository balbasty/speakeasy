import { Icon } from '../ui/bits.tsx';
import type { Bare } from './choose.ts';
import { general } from './content.ts';
import { hardTopics } from './mix.ts';

/** After a round across topics: where to practise what was hard. */
export function HardTopics({ did, hard, marked }: { did: readonly Bare[]; hard: readonly Bare[]; /** By the check. */ marked: readonly { item: Bare; topic: string }[] }) {
  const topics = hardTopics(general, did, hard, marked);
  return topics.length > 0 && <section class="card"><h2>What was hard</h2><p class="soft">You can practise each of these alone.</p>
    <ul class="topics">{topics.map(t => <li key={`${t.kind}/${t.id}`}><a href={`#/practise/${t.kind}/${t.id}`}><b>{t.name}</b><Icon name="next" /></a></li>)}</ul></section>;
}
