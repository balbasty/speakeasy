/** The people in the voice that we offer, out of 109 who read for the VCTK recordings of the University of Edinburgh. `speaker` is their number in the file. `pace`: how much longer than usual their sounds are, as some read fast. */
export const PEOPLE = [
  { id: 'p228', name: 'Woman, southern England', speaker: 90, pace: 1.1 },
  { id: 'p232', name: 'Man, southern England', speaker: 60, pace: 1.1 },
  { id: 'p252', name: 'Man, Edinburgh', speaker: 79, pace: 1.1 },
  { id: 'p270', name: 'Man, Yorkshire', speaker: 12, pace: 1.1 },
  { id: 'p253', name: 'Woman, Cardiff', speaker: 88, pace: 1.1 },
  { id: 'p293', name: 'Woman, Belfast', speaker: 78, pace: 1.1 },
] as const;
export type Person = (typeof PEOPLE)[number];
/** Somebody else in each conversation. */
export const RANDOM = 'random';
/** `lot` is drawn once for each conversation, from 0 to 1, so that nobody changes in the middle of one. */
export const personOf = (id: string, lot: number): Person => PEOPLE.find(p => p.id === id) ?? (id === RANDOM ? PEOPLE[Math.min(PEOPLE.length - 1, Math.floor(lot * PEOPLE.length))]! : PEOPLE[0]);
