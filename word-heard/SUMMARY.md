# "Check it": naming the word that was understood

December 2026, for the button "Check it" (branch `claude/feat/word-heard`). No new recordings were made. The model's kept output for "Say … again." was read once more: 18 synthetic British voices, all checked words, said right (clean, echo, noise) and with each likely mistake. 4,586 readings.

## One known mistake, with "not sure" in between

The mistake is named at the old limits (`strong`). The word itself counts as understood when it fits better than the mistake by more than 1 (0 for the short oo). That number was looked at on nine voices; these are the nine others. The old limits were set on some of the same voices.

| In 100 | The word | Another one | Not sure |
|---|---|---|---|
| Reliable sounds, good words (684) | 94 | 0 | 6 |
| Reliable sounds, mistakes (364) | 1 | 81 | 18 |
| Experimental sounds, good words (1,337) | 85 | 2 | 13 |
| Experimental sounds, mistakes (1,420) | 18 | 54 | 28 |

By sound and by mistake: `table.txt`. Other numbers than 1: `halves.txt`.

## One word out of a longer list (about 1,500 common words): not used

On a quarter of the readings, some other word fitted better than both the word and its mistake for 13 in 100 clear good words, and for 22 in 100 with echo or noise. The comparison with one known mistake named another word for about 2 in 100 of these. So the list would mostly add wrong names.

## Words alone: used later, see `single/SUMMARY.md`

`words-alone.txt` (from the older `syn2.jsonl`, 20 voices). Some pairs are good (ship and sheep, sit and seat, three and tree), many are weak (cup and cap, hat and hut, think and sink). Real British recordings of single words are often misread. "Check it" stays with "Say … again."

## Time and memory

The app itself, 4 processor cores shared with other work, one word after the other. `probe-*.txt`, script `probe.mjs`. "Page": the memory of the page's process.

| | First word | Later words (median) | Peak at the first word | Later peaks | Between words |
|---|---|---|---|---|---|
| Chromium, model kept | 5.1 s | 2.4 s | 896 MB | 580 MB | 580 MB |
| Chromium, model ended after each word | 5.5 s | 5.5 s | 841 MB | up to 885 MB | 215 MB |
| WebKitGTK, model kept | 11.3 s | 2.8 s | 1,694 MB | 990 MB | 880 to 990 MB |
| WebKitGTK, model ended after each word | 11.4 s | 10.5 s | 1,712 MB | 1,115 to 1,221 MB | 430 to 480 MB |

- So the model is kept during a round. After a page that died, it is ended after each word: slower, and higher peaks than later words of a kept model, but half the memory while the learner records.
- Right after the download, WebKitGTK still holds 1.8 to 3.7 GB of what the download left, for about 20 s. A check in that moment peaked at 3.2 GB (`probe-webkit-keep-right-after-download.txt`), and at 4.4 GB in a second run whose output was not kept. Safari on a phone takes memory back sooner when it runs short, but nobody has measured that.
- **Not measured:** a real phone, and learners.

## Running it again

`phr2.ts` reads the model's output files (not kept, about 650 MB), and `phr2.py` and `halves.py` need only `phr-0.json` and `phr-1.json` beside them (unpack the .gz) and `src/sounds/words.json` of the app.
