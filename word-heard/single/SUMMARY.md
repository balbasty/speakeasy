# "Check it" for words said alone (read again from saved outputs of the model; no new runs)
Files: words.txt (final app logic, per level and per word), sounds.txt (= fit.txt, limits and levels per comparison), syn2.txt (check on 20 synthetic voices), phrase.txt (second comparisons in the phrase), rows.jsonl.gz (all scores). Scripts: measure.ts, fit.py, final.ts, syn2.py, phrase.ts.
Limits were set on the same data as words.txt, so that table looks a little better than it is.

| Level | words | right word said: understood / another named / not sure | another word said: missed / named / not sure |
|---|---|---|---|
| reliable | 54 | 89 / 1 / 9 % of 306 | 3 / 84 / 13 % of 297 |
| experimental | 144 | 88 / 2 / 10 % of 792 | 5 / 83 / 12 % of 798 |
| weak | 85 | 70 / 3 / 27 % of 419 | 12 / 63 / 25 % of 455 |

20 synthetic voices, one comparison at a time: right words named as another 1 / 5 / 10 %, mistakes named 80 / 73 / 62 %, missed 4 / 8 / 8 %.
Mistakes here are other real words said by synthetic voices. Never measured: learners, sounds between two words; j as in "measure", v>f and b>p at the end of words alone.

## Words inside whole sentences (read from saved results, nothing built)
- 13 prepared sentences: none of 104 right words blamed, 11 of 104 mistakes missed.
- 17 other sentences: 43 % of mistakes missed, or -ed unsafe.
- Real conversation: 11 % of short i and 21 % of h heard as the other sound.
- The app's own 36 sentences were never measured. A check would need target words for each sentence, its spelling for the model, and more audio (4 s now, up to 15 s), so memory must be measured again.
- Useful phrases: the answer is free, so there is no known text to compare with.
