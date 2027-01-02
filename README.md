# Speakeasy

A free, unofficial web app for practising the tasks of official English speaking exams: Trinity GESE Grade 2 (A1), Grade 3 (A2), Grade 5 (B1), Grade 7 (B2) and ISE II (B2, all four skills), LanguageCert International ESOL SELT B1 (Speaking & Listening), LanguageCert General SELT (A2 to C1, practised at B2, all four skills), LanguageCert Academic SELT (B1 to C2, practised at B2, all four skills), IELTS Life Skills B1, IELTS for UKVI (General Training and Academic, all four skills), PTE Academic UKVI by Pearson (B1 to C2, practised at B2, all four skills), PTE Home A1, A2 and B1 by Pearson (speaking and listening) and Skills for English UKVI by PSI (B1 and B2, all four skills). It is not connected with any of them. The learner chooses one. [docs/PLAN.md](docs/PLAN.md) holds the design, the principles and the content format.

It is a static site. There is no server code, no cookies and no tracking. Recordings stay in memory on the device and are never saved, also when the optional check of sounds is on. Progress stays in the browser.

| Page | Address | Source |
|---|---|---|
| The app | `/` | `index.html`, `src/app/` |
| The listening examiner, experimental | `/trial-examiner` | `trial-examiner.html`, `src/trial-examiner/`, `src/understand/` |
| Free conversation, experimental, computers only | `/trial-chat` | `trial-chat.html`, `src/trial-chat/` |

The app's Settings lead to both experimental pages. They share the app's colours, letters and basic parts (`src/app/base.css`) and its choice of light or dark. The code calls them the examiner trial and the chat trial. Their addresses and the names of what they save stay as they are, so that links and saved models go on working. Two older trials, `/trial` and `/trial-check`, are gone: `public/_redirects` leads their addresses to the app, and “Delete everything” still removes what they left on a device.

The app contacts no other site, except Google if the learner turns on [sync](docs/GOOGLE_SYNC.md). The listening examiner contacts none. Only Free conversation may, to get its large models and its voice from Hugging Face.

## Run

Needs Node 22.18 or later.

```sh
npm ci
npm run dev        # work on the app. The experimental pages are at /trial-examiner.html and /trial-chat.html
npm run validate   # checks the content and its sound files
npm run typecheck
npm test
npm run build      # validates, gets the model files and the other voices that it can, then makes dist/
npm run preview    # serves dist/
npm run test:e2e   # runs the built site in a browser
npm run test:sizes # the same for phone, tablet and laptop at once, from one build
npm run test:voices  # another person as the examiner, somebody new each time, without a connection, and after an update
npm run test:sync  # Google Drive sync, against a made-up Google
npm run test:examiner   # tries The listening examiner in dist/ with the real models and synthetic speech; takes several minutes
npm run test:real -- --dist dist   # one part of GESE 7 with the real content, recordings and models; only the microphone is made up
npm run test:chat  # tries Free conversation with a stand-in model that obeys every attack
xvfb-run -a npm run test:webkit   # the same page in WebKit, the engine of Safari, with the engine's helper threads; needs webkit2gtk-driver and ffmpeg
npm run test:sounds -- --dist dist   # “Check my sounds” and “Check it” in the app, with the real model. Add --browser webkit under xvfb-run for WebKit. Not for a build without it (SOUND_CHECK=off npm run build)
```

`npm run dev` works without content. `npm run build` does not: it stops if the content of an exam or a sound file is missing or wrong. The browser tests build with the invented content in `test/fixture`. They need Playwright, which is not part of this project: install it globally.

## Content

- `src/app/lib/exams.ts` lists the exams that the app offers. What a new one needs is in docs/PLAN.md, under “Content format”.
- `content/<exam>.json` is the content of an exam, such as `gese-7` or `ise-2`. `scripts/check-exam.ts` checks its format, and `scripts/check-content.ts` how much there is and how hard it is.
- `public/audio/<exam>/<line id>.mp3` is the sound of each line the examiner says.
- `scripts/people/<exam>-<person>.json` says what the sounds of another examiner must be. They are not in Git: the workflow **Make voice files** makes them and puts them in a release, and `npm run people` gets them. See “Other people as the examiner” in docs/CONTENT.md.
- `content/general.json` is the general practice, checked by `scripts/check-general.ts`. Its sounds are in `public/audio/general/`.
- Ids are permanent, because progress is stored against them.

## Publish

Cloudflare Pages builds and publishes each push to `main`. These settings are entered in its dashboard:

- **Build command:** `npm run typecheck && npm test && npm run build`
- **Build output directory:** `dist`

The build writes `dist/_headers`, which Cloudflare reads. `scripts/headers.ts` holds the security policies and explains how the rules for the pages work together. It also writes `dist/sw.js`, which stores the app at the first visit and the sounds afterwards.

After a release, the next opening still shows the stored version at once and fetches the new one in the background (only the files that changed). The opening after that shows the new one. `src/app/sw.js` explains how, and what happens when that fails. The panel that shows while the app loads is `src/app/early.js`. The build joins it with `public/look.js` and the closed drawing of each entrance. `node e2e/start.mjs` tests all of this. With `--before <dist of an earlier version>` it also tests the way from that version and back.

The build also gets 442 MB of model files, in this order: from the live site, from the releases `models-1` (The listening examiner, 124 MB) and `models-2` (sound model, 318 MB) of this repository, and from Hugging Face (which refuses Cloudflare's builds with status 429). Every file is checked against its SHA-256. A place that refuses twice or does not work is not asked again, and the whole step ends after about 5 minutes. The sound model comes last, so it never keeps the others waiting.

Then it gets the sounds of other people as the examiner, about 330 MB: from the release that `scripts/people/` names, and what that does not give from the live site. That works only if neither the sounds nor the lines of the exam have changed since. This step ends after 3 minutes. If somebody's sounds cannot be had, the site is published without that voice, and whoever has it stored keeps it for the next time.

If a model cannot be had, the site is published without it. The end of the build log says so, and `/models/status.json` on the site says which models are there and why others are not. `/trial-examiner` offers only those. Everything else works as usual.

GitHub only runs the checks (`.github/workflows/check.yml`), and by hand the two workflows that make a release with files for the build. It does not publish the site.

## Credits

`src/credits.ts` lists everything in the site that other people made. The page `#/credits` and `dist/third-party.txt` are both made from it. To add something, add one object there. Licence texts come from the packages, or from `licences/` when a package or model holds none. The build stops if it bundles a package that the list does not name. After an update of `@litert-lm/core`, run `node scripts/litert-notices.mjs`: its package names none of the many projects inside it.

## Licences

- **Our code** is under the GNU General Public License, version 3 only: see [LICENSE](LICENSE).
- **Our texts** in `content/`, `test/understand/` and `docs/`, and **our recordings** in `public/audio/`, also those of other people as the examiner, are under [CC BY 4.0](licences/cc-by-4.0.txt). To credit us, write “Speakeasy”, link to https://github.com/balbasty/speakeasy, name the licence, and say whether you changed anything. The words of the app inside source files belong to the code.
- **Not ours to give:** the names of the exams and of the organisations behind them, the pages that the `source` fields point to, what `docs/EXAMS.md`, `docs/ISE-2.md` and `docs/PLAN.md` quote from those organisations, and the licence notices in `docs/model-files.md` and `docs/model-files-2.md`.
- **Recordings made with a voice by others** need the credit of that voice too. Those made with Piper voices name the Alba or VCTK recordings of the Centre for Speech Technology Research (CSTR), University of Edinburgh, under CC BY 4.0. See the credits in the app.
- Models, fonts, libraries and everything else that others made keep their own terms, which `#/credits` and `dist/third-party.txt` show.

## Speech models

`src/models.ts` fixes the revision, size and SHA-256 of every model file. Each file is checked before use, including saved copies. `src/hosts.ts` holds the address on Hugging Face: the build falls back on it, and Free conversation gets its large models there. If it changes, the security policy follows.

Large files are checked and saved in 16 MiB parts, so a phone never holds a second copy of a whole file. After changing a large file, run `node scripts/part-hashes.mjs` with the path of every large model file. It writes `src/parts.ts`.

`src/pool.ts` decides which models are in memory. The old one has ended before the next one loads. They all use the processor only.

## Models that understand the learner

`src/understand/` is described in [docs/PLAN.md](docs/PLAN.md). The page “The listening examiner” uses it, to try it on real devices, and so does the worker below.

`npm run models` downloads the pinned models, checks them, and writes them to `public/models` in parts, so that the site can serve them itself. The folder is not in Git. `npm run build` does this first and keeps what is already there. The learner's browser then contacts no other site. Node uses a proxy only with `NODE_USE_ENV_PROXY=1`.

New models need a new release, because a release never changes. Give them a new name in `src/served.ts` and in `.github/workflows/store-model-files.yml`, and write their licence notes in a new `docs/model-files-<number>.md`. After that is on `main`, run the workflow once by hand: on GitHub, **Actions**, **Store model files**, **Run workflow**. It makes a release of the parts, after checking them. If the release exists already, it fails and changes nothing.

For the app there is a second, closed worker in `src/examiner/`, a single file under `/examiner/` that cannot reach the network. The page of the app needs no wider policy for it. The app uses it for “The examiner answers what you ask”, which is on: `EXAMINER_ANSWERS` in `src/config.ts`. `EXAMINER_ANSWERS=off npm run build` makes a build without it, `EXAMINER_ANSWERS=off npm test` tests that way, and `npm run test:answers -- --dist <folder>` tries it in a build with `--mode fixture`. `npm run test:listener` tries it with the real models, also in WebKit with `-- --browser webkit`.

## Large models of Free conversation

`src/trial-chat/models.ts` fixes Gemma 4 E2B and E4B (2.0 and 3.0 GB) by revision, size and SHA-256. They come from Hugging Face, in 16 MiB parts that are checked before use and saved in the browser. After changing one, run `node scripts/chat-part-hashes.mjs` with the path of the new file.

Piper reads the replies, in a worker on the processor (`src/trial-chat/piper/`). Its voice is one file of 77 MB with 109 speakers, of whom `people.ts` offers six. It comes from Hugging Face by the same press as a large model, and is checked and saved in the same way. Until it is ready, or if it fails, a voice of the browser reads.

Piper needs sounds, not letters. eSpeak NG gives them, as it did when the voices learned. `espeak.wasm` holds that part of it with its British rules, built by `node scripts/espeak/build.mjs <empty folder>` from the commit in `espeak-source.ts`, which is the one that Piper uses. We build it ourselves because we must be able to point to its exact source: the npm package `phonemizer` does not name the version it holds. After a change of the commit, build it again and commit the file with it. `test/piper-sounds.json` holds what Piper's own program makes of 170 texts, and the tests want the same.

The engine is `@litert-lm/core`, at an exact version. The build serves it from `/engine/` in parts, and the worker joins and checks them. The worker is a classic one: in a module worker the engine needs `eval`, which the policy forbids. When you change the version, try the page on a real graphics chip. No test here can.

Nothing a person types or says is trusted, and nothing a model says:

- `src/safety/clean.ts` keeps only the characters of plain spoken English. All control tokens of the model hold others.
- `src/safety/safety.ts` looks for danger, threats, sexual content and unkind remarks, before a model sees a turn. The fixed replies and the help numbers are there.
- `check.ts` decides whether a reply may be shown and read aloud. If not, `course.ts` uses a prepared line, and the exchange never comes back in what the model reads.
- `test/attacks.ts` holds the attacks. Add every new one that gets through.
