import { useEffect, useState } from 'preact/hooks';
import { changeTopic, hasTopic, newState, parseState, type Topic } from '../lib/state.ts';
import { PREFIX, store } from '../lib/store.ts';
import { topicText } from './copy.ts';

/** Topics that a sync replaced with a newer one. They stay on this device until the learner uses or deletes them, because nobody can write them again. */
export const TOPICS_KEY = `${PREFIX}older-topics`;
/** Never exceeded by dropping one: when it is full, nothing more is taken in, and the learner is told to delete some. */
export const MOST = 20;
const listeners = new Set<() => void>();
export function olderTopics(): Topic[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(TOPICS_KEY) ?? '[]');
    return Array.isArray(all) ? all.slice(0, MOST).map(topic => parseState({ ...newState(), topic }).topic) : []; // checked as strictly as in a file
  } catch { return []; }
}
function write(all: Topic[]): boolean {
  try { if (all.length) localStorage.setItem(TOPICS_KEY, JSON.stringify(all)); else localStorage.removeItem(TOPICS_KEY); return true; } catch { return false; } finally { for (const fn of [...listeners]) fn(); }
}
const without = (all: Topic[], t: Topic) => all.filter(x => topicText(x) !== topicText(t));
/** Newest first. Returns whether they are safe: false, with nothing changed, if there is no room for all of them. */
export function keepTopics(more: Topic[]): boolean {
  const all = [...more, ...more.reduce(without, olderTopics())];
  return all.length <= MOST && write(all);
}
export const dropTopic = (t: Topic): boolean => write(without(olderTopics(), t));
/** Takes the older one back, and keeps the one it replaces in its place. Returns whether that worked. */
export function takeBack(t: Topic): boolean {
  const was = olderTopics(), now = store.state.topic;
  if (!write([...(hasTopic(now) ? [now] : []), ...without(without(was, t), now)])) return false; // one goes out and one comes in, so there is always room
  store.update(s => changeTopic(s, t.title, t.points));
  if (store.status === 'ok' && !store.refused) return true;
  write(was);
  return false;
}
export function useOlderTopics(): Topic[] {
  const [all, set] = useState(olderTopics);
  useEffect(() => { const on = () => set(olderTopics()); on(); listeners.add(on); addEventListener('storage', on); return () => { listeners.delete(on); removeEventListener('storage', on); }; }, []);
  return all;
}
