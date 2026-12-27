# How far the check of sounds can be trusted

Measurements are kept in the branch `claude/chore/benchmarks`. Look there before measuring anything.

The check compares how well a recording fits the word said right and the word with a likely mistake (`src/sounds/words.json`, `src/sounds/notation.ts`). It names a word only at the
limit given here or below. It makes two kinds of errors: it names a good word, or it misses a mistake.

**What was measured:** words in "Say … again." from synthetic British voices, and single words from British people (Wiktionary). The synthetic voices are clear, and their mistakes are made on purpose.
**For real people in the phrase, and for learners, all of this is unknown.** The British samples are small, so the real figure may be higher: "at most" is the upper bound (95%, one side).

## The first ten sounds

On clear synthetic British voices, about 2 in 100 good words or fewer were named. The limits were set on the same data, so this looks better than it is. The good words were heard clean, with echo and with noise.

| Sound | Limit | Named, synthetic | Named, British people | At most, in 100 | Missed |
|---|---|---|---|---|---|
| short i, experimental | −3.5 | 0 of 420 | 1 of 88 | 6 | long ee: 108 of 140 |
| long ee | −2.5 | 0 of 420 | 1 of 69 | 7 | short i: 46 of 140 |
| short oo (good), experimental | −3.5 | 0 of 300 | 1 of 41 | 12 | long oo: 60 of 100 |
| er (work), experimental | −3 | 5 of 270 | 0 of 21 | 14 | or: 26 of 90 |
| h | −3 | 0 of 360 | 1 of 52 | 9 | no h: 13 of 120 |
| no h | −4 | 0 of 330 | 0 of 57 | 6 | h: 5 of 110 |
| -ed as t, experimental | −4 | 4 of 270 | 0 of 14 | 20 | no ending: 9 of 90, one syllable more: 22 of 90 |
| -ed as d, experimental | −4 | 0 of 270 | 0 of 25 | 12 | no ending: 7 of 90, one syllable more: 46 of 90 |
| s at the end | −5 | 0 of 300 | 0 of 58 | 5 | no s: 1 of 100 |
| ch | −3.5 | 0 of 300 | 1 of 66 | 7 | sh: 19 of 100, s: 0 of 100 |

"Girl" and "helped" were each named 3 times in 30, so they are weak: their limit is −5, and the app says that it is often wrong about them. In 20 tries with all words right, no sentence about a sound ever came.
In fast, free conversation (EdAcc), good sounds are often weak or left out, so far more of them would be named. The app only checks single words and "Say … again.", which are said with more care.

## Five more experimental sounds, and j

Here the data was split first: some voices, and half of the British words, were used to choose the limits. The table shows only the other half (five voices, nine for th), which was used once and changed nothing in the limits.

| Sound | Limit | Good, clean | with echo | with noise | British people | At most, in 100 | Mistakes found |
|---|---|---|---|---|---|---|---|
| a (hat) | −1.5 | 2 of 60 | 2 of 60 | 0 of 60 | 5 of 41 | 24 | u: 22 of 60, ar: 37 of 60, e: 18 of 60 |
| u (cup) | −0.5 | 0 of 60 | 0 of 60 | 0 of 60 | 1 of 40 | 12 | a: 28 of 60, oo: 58 of 60, o as in hot: 0 of 60 |
| o (boat) | −1 | 1 of 60 | 10 of 60 | 2 of 60 | 0 of 34 | 9 | or: 35 of 60, o as in hot: 45 of 60 |
| th (think) | −3 | 2 of 72 | 7 of 72 | 7 of 72 | 4 of 30 | 28 | s: 60 of 72, t: 70 of 72, f: 0 of 72 |
| th (this) | −3 | 2 of 99 | 10 of 99 | 10 of 99 | 2 of 25 | 24 | z: 77 of 99, d: 87 of 99, v: 0 of 99 |
| j (job), **left out** | −1 | 0 of 60 | 7 of 60 | 17 of 60 | 6 of 12 | 76 | the sound in "usual": 9 of 60, ch: 47 of 60 |

- **The British "a":** the model writes "a" for most British people, in "hat" (43 of 75) and in "cup" (50 of 72). So "a" is now never a mistake in either. Before that, 26 of 75 good British "hat" words were named.
- **j is not checked in the phrase.** No j word is said there. The model writes "j" for most sounds of "usual", so it found that mistake in 9 of 60, but it named 6 of 12 good British words and 17 of 60 in noise. That is no better than chance.
- f and v in place of th are not counted as mistakes on purpose: the model often writes them for a good British th.
- "Month" is weak, like "girl". The others that the model often mishears in the phrase ("health", "north", "something") are said alone in the app.

## What "Check it" says

"Check it" has three answers: the word itself, the mistake, or "not sure". The mistake needs the limits above. The word itself counts as understood only when it fits better than the mistake by more than 1
(0 for the short oo), in the phrase. That number was looked at on nine synthetic voices, and this is what the nine others gave. The limits for the mistakes are older and were set on some of these voices.

| | The word was understood | Another was named | Not sure |
|---|---|---|---|
| Reliable sounds, good words (clean, echo, noise): 684 | 94 in 100 | 0 | 6 |
| Reliable sounds, mistakes made on purpose: 364 | 1 | 81 | 18 |
| Experimental sounds, good words: 1,337 | 85 | 2 | 13 |
| Experimental sounds, mistakes made on purpose: 1,420 | 18 | 54 | 28 |

- **Which mistake it was** is nearly always right once one is named. Only "a" (hat) and "u" (cup) mix up some of theirs: "ar" for "u", and "e" for "a".
- **A longer list does not help.** The model's favourite among 1,500 common words was another one for 13 in 100 good words, and for 22 in 100 with echo or noise. That list would name wrong words more often than the
  comparison with one known mistake does. So "We understood" uses that comparison, and says "not sure" for the rest.
- **What gets past it:** "e" for short i, "u" for short oo, "o as in hot" for u (cup) and "e" for er are nearly always taken for the word itself.

## Words said alone

Read again from saved outputs of the model, with no new runs: 7 synthetic voices saying the words of the general practice, and 912 recordings of single words by British people (Wiktionary). A mistake is here another real
word, such as "sheep" for "ship". The limits (`src/sounds/single.json`) were set on the same data, so the tables look a little better than they are. Set on one half, they named 0 to 3 in 100 good words of the other half where
the comparison is called reliable.

| Level | Words | Good words: understood / another named / not sure | Another word said: taken for the right one / named / not sure |
|---|---|---|---|
| reliable | 54 | 89 / 1 / 9 of 306 | 3 / 84 / 13 of 297 |
| experimental | 144 | 88 / 2 / 10 of 792 | 5 / 83 / 12 of 798 |
| weak | 85 | 70 / 3 / 27 of 419 | 12 / 63 / 25 of 455 |

With 20 synthetic voices (58 pairs, one comparison each), good words were named in 1, 5 and 10 of 100, and mistakes found in 80, 73 and 62.

- **Reliable:** or / er, h and no h, -ed and -s after most words, "back" / "bag", z for th. At most 3 in 100 good words named, for British people and for synthetic voices.
- **Experimental:** ship / sheep, a / e (bad), look and good, o / or (so), most th, ch / sh, voice at the end (price / prize), and extra endings. Mostly right for synthetic voices, but 3 to 8 in 100 good British words were named.
- **Weak:** a / u (cat, cut), n / ng, j, long oo, or in place of o (law), final v and b, and 14 words that the model hears worse than others, such as "three", "boat" and "full". For j said as in "measure" there were no recordings of the
  mistake with words alone, and for v and b at the end none at all.
- **A second comparison in the phrase**, for words such as "uncle" that belong to two topics, is always weak and needs −3. It was left out where it made good words "not sure": "called", "always", "birthday" and "evening" are
  checked for one sound only.
- **A word of the phrase that is in two topics** is weak as a whole if its second sound is: always, birthday, called, evening, help, ice, joke, love, road, street, this, uncle and weather. A mistake with its
  main sound keeps the level of that sound, and so do the numbers saved about it.
- **Not known:** learners, sounds halfway between two words, noise and real microphones, for words said alone.

## Louder recordings

The app brings each recording to the loudness of the examiner before the check hears it. That changes nothing that matters: 1,134 recordings (synthetic voices, and British people saying single words)
were checked with and without it, at -20 dB and made faint, at -40 dB, with a quiet room behind them. Of the sounds that are not experimental, no good word was named that was not named without it, and
as many mistakes were found (65 and 65 of 85, and 67 against 66 when faint). The typical margin moved by 0.13 or less. Handling noise and real phones were not measured.

## What it does not hear

- "E" or "ar" for the vowel of "work", "u" as in cup for the vowel of "good", and "e" for short i. It writes the first of these for good British speech too.
- The s at the end is not checked in a recording without sound above 4 kHz, such as from some headsets.
