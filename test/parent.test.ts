import { expect, it } from 'vitest';
import { parentOf } from '../src/app/lib/parent.ts';

const above = (path: string) => parentOf(path.split('/'));
it('gives every page below a tab one parent, and the main pages none', () => {
  for (const p of ['home', 'practise', 'my-topic', 'progress', 'settings']) expect(above(p), p).toBeNull();
  expect(parentOf([])).toBeNull();
  for (const p of ['topic', 'interactive', 'conversation', 'mock', 'quiet', 'mix', 'review', 'sounds', 'sentences', 'phrases']) expect(above(`practise/${p}`), p).toEqual({ path: 'practise', name: 'Practise' });
  expect(above('practise/sounds/i-ee')).toEqual({ path: 'practise/sounds', name: 'Sounds and words' });
  expect(above('practise/sentences/longer')).toEqual({ path: 'practise/sentences', name: 'Short sentences' });
  expect(above('practise/phrases/opinions')).toEqual({ path: 'practise/phrases', name: 'Useful phrases' });
  expect(above('exam')).toEqual({ path: 'home', name: 'Home' });
  for (const from of [null, 'home', 'practise/topic', 'privacy', 'choose', 'nothing']) expect(parentOf(['choose'], from), String(from)).toEqual({ path: 'home', name: 'Home' });
  for (const [path, name] of Object.entries({ practise: 'Practise', settings: 'Settings', 'my-topic': 'My topic', progress: 'Progress', exam: 'About the exam' })) expect(parentOf(['choose'], path)).toEqual({ path, name }); expect(parentOf(['exam'], 'practise')).toEqual({ path: 'home', name: 'Home' });
  for (const p of ['privacy', 'credits', 'credits/e5']) expect(above(p), p).toEqual({ path: 'settings', name: 'Settings' });
});
