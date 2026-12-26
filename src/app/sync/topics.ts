import { useEffect, useState } from 'preact/hooks';
import { changeTopic, hasTopic, newState, parseState, prepOf } from '../lib/state.ts';
import { PREFIX, store } from '../lib/store.ts';
import { topicText } from './copy.ts';
import type { Kept } from './engine.ts';

/** Topics that a sync replaced with a newer one, each with its exam. They stay on this device until the learner uses or deletes them, because nobody can write them again. */
export const TOPICS_KEY = `${PREFIX}older-topics-2`;
/** Where they were when Grade 7 was the only exam. */
export const OLD_KEY = `${PREFIX}older-topics`;
/** For all exams together. Never exceeded by dropping one: when it is full, nothing more is taken in, and the learner is told to delete some. */
export const MOST = 20;
const listeners = new Set<() => void>();
/** Checked as strictly as in a file. One that cannot be read says nothing about the others. */
function read(key: string, as: (x: unknown) => unknown): Kept[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return !Array.isArray(all) ? [] : all.slice(0, 2 * MOST).flatMap((x): Kept[] => {
      try { const { exam, topic } = as(x) as Kept; if (typeof exam !== 'string') return []; return [{ exam, topic: prepOf(parseState({ ...newState(), exams: { [exam]: { practices: [], topic, examDate: null, dateAt: 0 } } }), exam).topic }]; } catch { return []; }
    });
  } catch { return []; }
}
export function olderTopics(): Kept[] {
  const all = read(TOPICS_KEY, x => x), old = read(OLD_KEY, topic => ({ exam: 'gese-7', topic }));
  return old.length ? [...all, ...all.reduce(without, old)] : all;
}
function write(all: Kept[]): boolean {
  try { if (all.length) localStorage.setItem(TOPICS_KEY, JSON.stringify(all)); else localStorage.removeItem(TOPICS_KEY); localStorage.removeItem(OLD_KEY); return true; } catch { return false; } finally { for (const fn of [...listeners]) fn(); }
}
const without = (all: Kept[], t: Kept) => all.filter(x => x.exam !== t.exam || topicText(x.topic) !== topicText(t.topic));
/** Newest first. Returns whether they are safe: false, with nothing changed, if there is no room for all of them. */
export function keepTopics(more: Kept[]): boolean {
  const all = [...more, ...more.reduce(without, olderTopics())];
  return all.length <= MOST && write(all);
}
export const dropTopic = (t: Kept): boolean => write(without(olderTopics(), t));
/** Takes the older one back, and keeps the one it replaces in its place. Returns whether that worked. */
export function takeBack(t: Kept): boolean {
  const was = olderTopics(), now: Kept = { exam: t.exam, topic: prepOf(store.state, t.exam).topic };
  if (!write([...(hasTopic(now.topic) ? [now] : []), ...without(without(was, t), now)])) return false; // one goes out and one comes in, so there is always room
  store.update(s => changeTopic(s, t.exam, t.topic.title, t.topic.points));
  if (store.status === 'ok' && !store.refused) return true;
  write(was);
  return false;
}
export function useOlderTopics(): Kept[] {
  const [all, set] = useState(olderTopics);
  useEffect(() => { const on = () => set(olderTopics()); on(); listeners.add(on); addEventListener('storage', on); return () => { listeners.delete(on); removeEventListener('storage', on); }; }, []);
  return all;
}
