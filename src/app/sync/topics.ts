import { useEffect, useState } from 'preact/hooks';
import { changeTopic, newState, parseState, type Topic } from '../lib/state.ts';
import { PREFIX, store } from '../lib/store.ts';
import { topicText } from './copy.ts';

/** Topics that a sync replaced with a newer one. They stay on this device until the learner uses or deletes them, because nobody can write them again. */
export const TOPICS_KEY = `${PREFIX}older-topics`;
const MOST = 5;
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
/** Newest first. Returns whether they are safe. */
export const keepTopics = (more: Topic[]): boolean => write([...more, ...more.reduce(without, olderTopics())].slice(0, MOST));
export const dropTopic = (t: Topic): boolean => write(without(olderTopics(), t));
/** Takes the older one back. The one it replaces is kept in its place. */
export function takeBack(t: Topic): void {
  if (!keepTopics([store.state.topic].filter(x => topicText(x) !== topicText(t) && topicText(x) !== '["",[]]'))) return;
  store.update(s => changeTopic(s, t.title, t.points));
  dropTopic(t);
}
export function useOlderTopics(): Topic[] {
  const [all, set] = useState(olderTopics);
  useEffect(() => { const on = () => set(olderTopics()); on(); listeners.add(on); addEventListener('storage', on); return () => { listeners.delete(on); removeEventListener('storage', on); }; }, []);
  return all;
}
