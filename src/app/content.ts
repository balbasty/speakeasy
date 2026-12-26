import type { Exam } from './lib/types.ts';
export default Object.values(import.meta.glob<Exam>('../../content/gese-7.json', { eager: true, import: 'default' }));
