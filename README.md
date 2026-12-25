# Speakeasy

A free, unofficial web app for practising the tasks of an official English speaking exam: Trinity GESE Grade 7 (B2). [docs/PLAN.md](docs/PLAN.md) holds the design, the principles and the content format.

It is a static site. There is no server code, no cookies and no tracking. Recordings stay in memory on the device and are never saved. Progress stays in the browser.

| Page | Address | Source |
|---|---|---|
| The app | `/` | `index.html`, `src/app/` |
| Speech model trial | `/trial` | `trial.html`, the files directly in `src/` |

The app contacts no other site. Only the trial page may, to get speech models from Hugging Face.

## Run

Needs Node 22.18 or later.

```sh
npm ci
npm run dev        # work on the app. The trial is at /trial.html
npm run validate   # checks the content and its sound files
npm run typecheck
npm test
npm run build      # validates, then makes dist/
npm run preview    # serves dist/
npm run test:e2e   # runs the built site in a browser
```

`npm run dev` works without content. `npm run build` does not: it stops if `content/gese-7.json` or a sound file is missing or wrong. The browser tests build with the invented content in `test/fixture`. They need Playwright, which is not part of this project: install it globally.

## Content

- `content/gese-7.json` is the exam. `scripts/check-exam.ts` checks its format.
- `public/audio/gese-7/<line id>.mp3` is the sound of each line the examiner says.
- Ids are permanent, because progress is stored against them.

## Publish

Cloudflare Pages builds and publishes each push to `main`. These settings are entered in its dashboard:

- **Build command:** `npm run typecheck && npm test && npm run build`
- **Build output directory:** `dist`

The build writes `dist/_headers`, which Cloudflare reads. `scripts/headers.ts` holds the security policies and explains how the rules for `/` and `/trial` work together. It also writes `dist/sw.js`, which stores the app at the first visit and the sounds afterwards.

GitHub only runs the checks (`.github/workflows/check.yml`). It publishes nothing.

## Speech models of the trial

`src/models.ts` fixes the revision, size and SHA-256 of every model file. Each file is checked before use, including saved copies. `src/config.ts` holds the address they come from. If it changes, the security policy follows.

Large files are checked and saved in 16 MiB parts, so a phone never holds a second copy of a whole file. After changing a large file, run `node scripts/part-hashes.mjs` with the path of every large model file. It writes `src/parts.ts`.

`src/pool.ts` decides which models are in memory. By default there is one at a time, and the old one has ended before the next one loads. Phones and tablets use the processor only.

The word pairs and their sounds are in `src/pairs.ts`.

## Models that understand the learner

`src/understand/` is described in [docs/PLAN.md](docs/PLAN.md). The app does not use it yet.

`node scripts/model-files.mjs` downloads the pinned models, checks them, and writes them to `public/models` in parts, so that the site can serve them itself. The folder is not in Git: the build has to run this first. The learner's browser then contacts no other site.

Before the app can use them, the policy for `/` in `scripts/headers.ts` needs `'wasm-unsafe-eval'` in `script-src` and `blob:` in `worker-src`. `connect-src` stays `'self'`.
