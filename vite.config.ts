import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { MODELS } from './src/models.ts';
import { MODEL_FILE_HOSTS, MODEL_HOST } from './src/config.ts';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

const CSP = [
  "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'", "img-src 'self'", "font-src 'self'", "media-src blob:",
  `connect-src 'self' ${new URL(MODEL_HOST).origin} ${MODEL_FILE_HOSTS.join(' ')}`, "worker-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

/** Headers for hosts that can send them (Cloudflare reads this file; GitHub Pages does not). Isolation lets the engine use several processor cores. */
const HEADERS = `/*
  Content-Security-Policy: ${CSP}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: microphone=(self), camera=(), geolocation=(), display-capture=(), payment=(), usb=(), serial=(), hid=(), midi=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
`;

/** Cloudflare refuses files over 25 MiB, and one engine file is larger. So the engine is served in parts, which the worker joins and checks. */
const LIMIT = 25 * 1024 * 1024, PART = 16 * 1024 * 1024;
const engineFile = (f: string) => readFileSync(path(`./node_modules/onnxruntime-web/dist/${f}`));
const parts: Record<string, Buffer> = {};
const engine = Object.fromEntries((['wasm', 'webgpu'] as const).map(kind => {
  const name = `ort-wasm-simd-threaded${kind === 'webgpu' ? '.asyncify' : ''}`; // the plain one is half the size
  const wasm = engineFile(`${name}.wasm`);
  parts[`${name}.mjs`] = engineFile(`${name}.mjs`);
  const names: string[] = [];
  for (let at = 0; at < wasm.length; at += PART) {
    names.push(`${name}.${names.length}.wasm`);
    parts[names.at(-1)!] = wasm.subarray(at, at + PART);
  }
  return [kind, { mjs: `${name}.mjs`, wasm: names, check: [wasm.length, createHash('sha256').update(wasm).digest('hex')] }];
}));

/** The notices that the licences of the software in the page ask us to keep. */
function notices(): string {
  const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
  const parts = ['preact', '@huggingface/transformers', '@huggingface/jinja', '@huggingface/tokenizers', '@fontsource/limelight'].map(p => `${p}\n\n${readFileSync(path(`./node_modules/${p}/LICENSE`), 'utf8').trim()}`);
  parts.push(`onnxruntime-web, onnxruntime-common (https://github.com/microsoft/onnxruntime)\nIts own third-party notices: https://github.com/microsoft/onnxruntime/blob/main/ThirdPartyNotices.txt\n\nMIT License\n\nCopyright (c) Microsoft Corporation\n\n${MIT}`);
  parts.push(`Models, downloaded from Hugging Face only when chosen\n\n${MODELS.map(m => `${m.repo} (revision ${m.revision}): ${m.licence}`).join('\n')}`);
  return `Software, font and models used by this page\n\n${parts.join(`\n\n${'='.repeat(72)}\n\n`)}\n`;
}

function site(): Plugin {
  return {
    name: 'site',
    configureServer(server) { // the dev server would rewrite these files, so hand them over as they are
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0]?.split('/engine/')[1];
        if (!name || !parts[name]) return next();
        res.setHeader('Content-Type', name.endsWith('wasm') ? 'application/wasm' : 'text/javascript');
        res.end(parts[name]);
      });
    },
    transformIndexHtml: { order: 'post', handler: (html, ctx) => (ctx.server ? html : html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <meta name="referrer" content="no-referrer" />`)) },
    writeBundle(options) {
      mkdirSync(`${options.dir}/engine`, { recursive: true });
      for (const [f, bytes] of Object.entries(parts)) writeFileSync(`${options.dir}/engine/${f}`, bytes);
      for (const f of readdirSync(`${options.dir}/assets`)) if (f.startsWith('ort-wasm')) rmSync(`${options.dir}/assets/${f}`); // a second copy that is never used
      writeFileSync(`${options.dir}/third-party.txt`, notices());
      writeFileSync(`${options.dir}/_headers`, HEADERS);
      for (const f of readdirSync(options.dir!, { recursive: true, encoding: 'utf8' })) if (statSync(`${options.dir}/${f}`).size > LIMIT) throw new Error(`${f} is over 25 MiB, which Cloudflare refuses`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [site()],
  define: { __ENGINE__: JSON.stringify(engine) },
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 2000 },
  test: { include: ['test/**/*.test.ts'] },
});
