// A print of a page, to compare it with an earlier build. Used by e2e/same.mjs and e2e/same-read.mjs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { option } from './serve.mjs';

/** The page as text, with what is chosen and typed. The names of files, the date of today, all that runs with the clock, and the empty styles that a picture leaves behind are left out. */
const read = page => page.evaluate(() => {
  const all = document.body.cloneNode(true), here = [...document.body.querySelectorAll('input, textarea, select, button')]; [...all.querySelectorAll('input, textarea, select, button')].forEach((e, i) => { const { checked, value, disabled } = here[i]; e.setAttribute('data-is', JSON.stringify([checked, value, disabled])); });
  for (const e of all.querySelectorAll('script, style, link, .entrance, #early')) e.remove();
  return all.innerHTML.replace(/ style=""/g, '').replace(/(assets\/[\w-]+?)-[\w-]{8}\./g, '$1.').replace(/\d+:\d\d/g, '0:00').replace(/ min="\d{4}-\d\d-\d\d"/g, ' min="2027-01-15"').replace(/It took [^.<]*/g, 'It took some time').replace(/>\s*</g, '>\n<');
});
/** Prints for the file `path`. `--keep <folder>` writes the pages themselves too, and a picture of each. `--write yes` makes the prints anew: only for a change that is wanted. */
export function printer(path) {
  const pages = {}, keep = option('--keep'); if (keep) mkdirSync(keep, { recursive: true });
  return {
    shot: async (page, name) => { const text = await read(page); assert.ok(!(name in pages), name); pages[name] = createHash('sha256').update(text).digest('hex').slice(0, 16); if (keep) { writeFileSync(join(keep, `${name}.html`), text); await page.screenshot({ path: join(keep, `${name}.png`), fullPage: true, animations: 'disabled', mask: [page.locator('.soundbar .count')] }); } },
    compare: () => { if (option('--write')) writeFileSync(path, `${JSON.stringify(pages, null, 2)}\n`); assert.deepEqual(pages, JSON.parse(readFileSync(path, 'utf8'))); console.log(`${Object.keys(pages).length} pages are as they were`); },
  };
}
