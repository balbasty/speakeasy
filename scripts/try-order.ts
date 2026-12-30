// For a second reader: prints each text to put in order as the screen shows it, without the key. Usage: node scripts/try-order.ts [file.json]
import { readFileSync } from 'node:fs';
import type { Exam } from '../src/app/lib/types.ts';

const { bank = [] } = JSON.parse(readFileSync(process.argv[2] ?? 'content/pte-academic.json', 'utf8')) as Exam;
for (const i of bank) if (i.kind === 'order') console.log(`${i.id} ${i.title}\n${i.start.map((p, k) => `  ${k + 1}. ${i.parts[p]}`).join('\n')}\n`);
