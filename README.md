# Speakeasy

A free, unofficial web app for practising the tasks of official English speaking exams: Trinity GESE Grade 5 (B1), Grade 7 (B2) and ISE II (B2, also reading and writing), and LanguageCert International ESOL SELT B1 (Speaking & Listening) for now. The learner chooses one. [docs/PLAN.md](docs/PLAN.md) holds the design, the principles and the content format.

It is a static site. There is no server code, no cookies and no tracking. Recordings stay in memory on the device and are never saved, also when the optional check of sounds is on. Progress stays in the browser.

| Page | Address | Source |
|---|---|---|
| The app | `/` | `index.html`, `src/app/` |
| Speech model trial | `/trial` | `trial.html`, the files directly in `src/` |
| Examiner trial | `/trial-examiner` | `trial-examiner.html`, `src/trial-examiner/`, `src/understand/` |
| Chat trial, computers only | `/trial-chat` | `trial-chat.html`, `src/trial-chat/` |
| Check trial, linked from nowhere | `/trial-check` | `trial-check.html`, `src/trial-check/`, `src/sounds/` |

The app contacts no other site, except Google if the learner turns on [sync](docs/GOOGLE_SYNC.md). The examiner trial contacts none. Only the speech model trial, the chat trial and the check trial may, to get their models from Hugging Face.

## Run

Needs Node 22.18 or later.

```sh
npm ci
npm run dev        # work on the app. The trial is at /trial.html
npm run validate   # checks the content and its sound files
npm run typecheck
npm test
npm run build      # validates, gets the model files it can, then makes dist/
npm run preview    # serves dist/
npm run test:e2e   # runs the built site in a browser
npm run test:sizes # the same for phone, tablet and laptop at once, from one build
npm run test:sync  # Google Drive sync, against a made-up Google
npm run test:examiner   # tries dist/ with the real models and synthetic speech; takes several minutes
npm run test:chat  # tries the chat trial with a stand-in model that obeys every attack
xvfb-run -a npm run test:webkit   # the same page in WebKit, the engine of Safari, with the engine's helper threads; needs webkit2gtk-driver and ffmpeg
npm run test:check -- --dist dist --models <folder>   # the check trial with the real model, in Chromium. Add --browser webkit under xvfb-run for WebKit
npm run test:sounds -- --dist dist   # “Check my sounds” and “Check it” in the app, with the real model. WebKit as above. Not for a build without it (SOUND_CHECK=off npm run build)
```

`npm run dev` works without content. `npm run build` does not: it stops if the content of an exam or a sound file is missing or wrong. The browser tests build with the invented content in `test/fixture`. They need Playwright, which is not part of this project: install it globally.

## Content

- `src/app/lib/exams.ts` lists the exams that the app offers. What a new one needs is in docs/PLAN.md, under “Content format”.
- `content/<exam>.json` is the content of an exam, such as `gese-7` or `ise-2`. `scripts/check-exam.ts` checks its format, and `scripts/check-content.ts` how much there is and how hard it is.
- `public/audio/<exam>/<line id>.mp3` is the sound of each line the examiner says.
- `content/general.json` is the general practice, checked by `scripts/check-general.ts`. Its sounds are in `public/audio/general/`.
- Ids are permanent, because progress is stored against them.

## Publish

Cloudflare Pages builds and publishes each push to `main`. These settings are entered in its dashboard:

- **Build command:** `npm run typecheck && npm test && npm run build`
- **Build output directory:** `dist`

The build writes `dist/_headers`, which Cloudflare reads. `scripts/headers.ts` holds the security policies and explains how the rules for the pages work together. It also writes `dist/sw.js`, which stores the app at the first visit and the sounds afterwards.

After a release, the next opening still shows the stored version at once and fetches the new one in the background (only the files that changed). The opening after that shows the new one. `src/app/sw.js` explains how, and what happens when that fails. The panel that shows while the app loads is `src/app/early.js`. The build joins it with `public/look.js` and the closed drawing of each entrance. `node e2e/start.mjs` tests all of this. With `--before <dist of an earlier version>` it also tests the way from that version and back.

The build also gets 442 MB of model files, in this order: from the live site, from the releases `models-1` (examiner trial, 124 MB) and `models-2` (sound model, 318 MB) of this repository, and from Hugging Face (which refuses Cloudflare's builds with status 429). Every file is checked against its SHA-256. A place that refuses twice or does not work is not asked again, and the whole step ends after about 5 minutes. The sound model comes last, so it never keeps the others waiting.

If a model cannot be had, the site is published without it. The end of the build log says so, and `/models/status.json` on the site says which models are there and why others are not. `/trial-examiner` offers only those. Everything else works as usual.

GitHub only runs the checks (`.github/workflows/check.yml`). It publishes nothing.

## Credits

`src/credits.ts` lists everything in the site that other people made. The page `#/credits` and `dist/third-party.txt` are both made from it. To add something, add one object there. Licence texts come from the packages, or from `licences/` when a package or model holds none. The build stops if it bundles a package that the list does not name. After an update of `@litert-lm/core`, run `node scripts/litert-notices.mjs`: its package names none of the many projects inside it.

## Speech models of the trial

`src/models.ts` fixes the revision, size and SHA-256 of every model file. Each file is checked before use, including saved copies. `src/hosts.ts` holds the address they come from. If it changes, the security policy follows.

Large files are checked and saved in 16 MiB parts, so a phone never holds a second copy of a whole file. After changing a large file, run `node scripts/part-hashes.mjs` with the path of every large model file. It writes `src/parts.ts`.

`src/pool.ts` decides which models are in memory. By default there is one at a time, and the old one has ended before the next one loads. Phones and tablets use the processor only.

The word pairs and their sounds are in `src/pairs.ts`.

## Models that understand the learner

`src/understand/` is described in [docs/PLAN.md](docs/PLAN.md). The app does not use it yet: only the examiner trial does, to try it on real devices.

`npm run models` downloads the pinned models, checks them, and writes them to `public/models` in parts, so that the site can serve them itself. The folder is not in Git. `npm run build` does this first and keeps what is already there. The learner's browser then contacts no other site. Node uses a proxy only with `NODE_USE_ENV_PROXY=1`.

New models need a new release, because a release never changes. Give them a new name in `src/served.ts` and in `.github/workflows/store-model-files.yml`, and write their licence notes in a new `docs/model-files-<number>.md`. After that is on `main`, run the workflow once by hand: on GitHub, **Actions**, **Store model files**, **Run workflow**. It makes a release of the parts, after checking them. If the release exists already, it fails and changes nothing.

Before the app can use them, the policy for `/` in `scripts/headers.ts` needs `'wasm-unsafe-eval'` in `script-src` and `blob:` in `worker-src`. `connect-src` stays `'self'`.

## Large models of the chat trial

`src/trial-chat/models.ts` fixes Gemma 4 E2B and E4B (2.0 and 3.0 GB) by revision, size and SHA-256. They come from Hugging Face, in 16 MiB parts that are checked before use and saved in the browser. After changing one, run `node scripts/chat-part-hashes.mjs` with the paths of both files.

The engine is `@litert-lm/core`, at an exact version. The build serves it from `/engine/` in parts, and the worker joins and checks them. The worker is a classic one: in a module worker the engine needs `eval`, which the policy forbids. When you change the version, try the page on a real graphics chip. No test here can.

Nothing a person types or says is trusted, and nothing a model says:

- `clean.ts` keeps only the characters of plain spoken English. All control tokens of the model hold others.
- `safety.ts` looks for danger, threats, sexual content and unkind remarks, before a model sees a turn. The fixed replies and the help numbers are there.
- `check.ts` decides whether a reply may be shown and read aloud. If not, `course.ts` uses a prepared line, and the exchange never comes back in what the model reads.
- `test/attacks.ts` holds the attacks. Add every new one that gets through.
