import { it } from 'vitest';
import { general } from 'REPO/src/app/general/content.ts';
import { isAgain, wordsOf } from 'REPO/src/app/general/types.ts';
import { soundIn } from 'REPO/src/check/sounds.ts';
it('x', () => { for (const t of general.sounds) { const own: any = {}, other: any = {}; for (const w of wordsOf(t)) if (isAgain(general, w)) ((t.again ?? []).includes(w) ? own : other)[soundIn(w)?.id ?? 'none'] = [...((((t.again ?? []).includes(w) ? own : other)[soundIn(w)?.id ?? 'none']) ?? []), w]; console.log(t.id, 'OWN', JSON.stringify(own), 'OTHER', JSON.stringify(other)); } });
