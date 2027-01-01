import type { Exam } from '../../src/app/lib/types.ts';
import { easy } from './gese-2.ts';

const SCENES: Record<string, string> = { home: 'town', pets: 'village', bedroom: 'day' };
/** The same kind of exam at A2, with ids and drawings of its own. All of it is invented. */
export const easyA2 = (): Exam => {
  const e = JSON.parse(JSON.stringify(easy()).replaceAll('"easy-', '"plain-').replaceAll('Fake easy', 'Fake plain').replace(/"scene":"(\w+)"/g, (_, s: string) => `"scene":"${SCENES[s]}"`)) as Exam;
  return { ...e, id: 'gese-3', level: 'A2', mock: { ...e.mock, minutes: 7 } };
};
export default easyA2();
