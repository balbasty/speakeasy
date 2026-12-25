# Speakeasy: speech model trial

A small static page that tests how well speech models in the browser hear pairs of English words (ship/sheep, think/sink), how fast they run, and whether a device can cope with them. It comes before a planned app for practising English speaking exams.

Recordings stay in memory on the device. The page has no server code, cookies or tracking. Model files come from Hugging Face, only when a model is chosen.

## Run

Needs Node 22.18 or later.

```sh
npm ci
npm run dev        # work on the page
npm run typecheck
npm test
npm run build      # makes dist/
npm run preview    # serves dist/
```

## Publish

Cloudflare builds and publishes each push to `main`. Its settings are in `wrangler.jsonc`, and these are entered in its dashboard:

- **Build command:** `npm run typecheck && npm test && npm run build`
- **Deploy command:** `npx wrangler deploy`

The build writes `dist/_headers`, which Cloudflare reads. It adds security headers and lets the models use several processor cores.

GitHub only runs the checks (`.github/workflows/check.yml`). It publishes nothing.

## Models

`src/models.ts` fixes the revision, size and SHA-256 of every model file. Each file is checked before use, including saved copies. `src/config.ts` holds the address they come from. If it changes, the security policy follows.

The word pairs and their sounds are in `src/pairs.ts`.
