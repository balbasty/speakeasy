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

The same `dist/` works on both hosts.

- **GitHub Pages:** in Settings, Pages, set the source to **GitHub Actions**. `.github/workflows/deploy.yml` checks, builds and publishes each push to `main`. Pull requests are checked but not published.
- **Cloudflare:** build command `npm run build`, deploy command `npx wrangler deploy`. Settings are in `wrangler.jsonc`.

Cloudflare reads `dist/_headers`, which the build writes. It adds security headers and lets the models use several processor cores. GitHub Pages cannot send headers, so there the page relies on the policy in its `<meta>` tag. That tag cannot stop other sites from showing the page in a frame, and models use one core.

## Models

`src/models.ts` fixes the revision, size and SHA-256 of every model file. Each file is checked before use, including saved copies. `src/config.ts` holds the address they come from. If it changes, the security policy follows.

The word pairs and their sounds are in `src/pairs.ts`.
