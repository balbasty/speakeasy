import type { Exam } from './lib/types.ts';
export default Object.values(import.meta.glob<Exam>('../../content/*.json', { eager: true, import: 'default' }));
