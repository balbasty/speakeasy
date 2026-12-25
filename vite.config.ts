import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { MODELS } from './src/models.ts';
import { MODEL_FILE_HOSTS, MODEL_HOST } from './src/config.ts';
import { APP_CSP, chatCsp, EXAMINER_CSP, headersFile, trialCsp } from './scripts/headers.ts';
import { SOURCES } from './src/understand/models.ts';
import { SOURCES as CHATS } from './src/trial-chat/models.ts';
import { publish, summary } from './scripts/models.ts';
import { filesOf, worker } from './scripts/worker.ts';
import { linesOf } from './src/app/lib/types.ts';
import { fixture } from './test/fixture/content.ts';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const HOSTS = [new URL(MODEL_HOST).origin, ...MODEL_FILE_HOSTS]; // for the trial page only

/** Cloudflare refuses files over 25 MiB, and one engine file is larger. So the engine is served in parts, which the worker joins and checks. */
const LIMIT = 25 * 1024 * 1024, PART = 16 * 1024 * 1024;
const fromPackage = (f: string) => readFileSync(path(`./node_modules/${f}`));
const parts: Record<string, Buffer> = {};
/** Cuts one engine file into parts, and says what the whole must be. */
function cut(wasm: Buffer, name: string): { wasm: string[]; check: [number, string] } {
  const names: string[] = [];
  for (let at = 0; at < wasm.length; at += PART) {
    names.push(`${name}.${names.length}.wasm`);
    parts[names.at(-1)!] = wasm.subarray(at, at + PART);
  }
  return { wasm: names, check: [wasm.length, createHash('sha256').update(wasm).digest('hex')] };
}
const engine = Object.fromEntries((['wasm', 'webgpu'] as const).map(kind => {
  const name = `ort-wasm-simd-threaded${kind === 'webgpu' ? '.asyncify' : ''}`; // the plain one is half the size
  parts[`${name}.mjs`] = fromPackage(`onnxruntime-web/dist/${name}.mjs`);
  // Browsers may keep the policy of a stored file when its content is the same, so a new policy means a new address.
  return [kind, { mjs: `${name}.mjs?${createHash('sha256').update(EXAMINER_CSP).digest('hex').slice(0, 8)}`, ...cut(fromPackage(`onnxruntime-web/dist/${name}.wasm`), name) }];
}));
/** The engine of the large models, for the chat trial. `older` is for browsers that cannot pause WebAssembly, such as Safari 26. */
const chatEngine = Object.fromEntries(Object.entries({ fast: 'litertlm_wasm_internal', plain: 'litertlm_wasm_compat_internal', older: 'litertlm_wasm_compat_asyncify_internal' }).map(([kind, name]) => {
  parts[`${name}.js`] = fromPackage(`@litert-lm/core/wasm/${name}.js`);
  return [kind, { js: `${name}.js`, ...cut(fromPackage(`@litert-lm/core/wasm/${name}.wasm`), name) }];
}));

/** The notices that the licences of the software in the page ask us to keep. */
function notices(served: readonly string[]): string {
  const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
  const parts = ['preact', '@huggingface/transformers', '@huggingface/jinja', '@huggingface/tokenizers', '@fontsource/young-serif', '@fontsource-variable/cabin'].map(p => `${p}\n\n${readFileSync(path(`./node_modules/${p}/LICENSE`), 'utf8').trim()}`);
  parts.push(`onnxruntime-web, onnxruntime-common (https://github.com/microsoft/onnxruntime)\nIts own third-party notices: https://github.com/microsoft/onnxruntime/blob/main/ThirdPartyNotices.txt\n\nMIT License\n\nCopyright (c) Microsoft Corporation\n\n${MIT}`);
  parts.push(`Models, downloaded from Hugging Face only when chosen\n\n${MODELS.map(m => `${m.repo} (revision ${m.revision}): ${m.licence}`).join('\n')}`);
  const from = (repo: string) => (repo.includes('e5') ? ['intfloat/e5-small-v2', 'Microsoft Corporation'] : [`UsefulSensors/${repo.split('/')[1]!.replace('-ONNX', '')}`, '2025 Useful Sensors, Inc. (dba Moonshine AI)']);
  const models = SOURCES.filter(s => served.includes(s.id));
  if (models.length) parts.push(`Models that understand the learner, served by this site as they were published, in parts\n\n${models.map(s => `${s.repo} (revision ${s.revision}), an ONNX copy of ${from(s.repo)[0]}: ${s.licence}\nCopyright (c) ${from(s.repo)[1]}\n\n`).join('')}MIT License\n\n${MIT}`);
  parts.push(`@litert-lm/core, @litertjs/utils (https://github.com/google-ai-edge/LiteRT-LM, https://github.com/google-ai-edge/LiteRT), unchanged, the engine in parts\nCopyright Google LLC. Licensed under the Apache License, Version 2.0. Its text is the same as above, under @huggingface/transformers.`);
  parts.push(`Large models of the chat trial, downloaded from Hugging Face only when chosen, unchanged\n\n${Object.values(CHATS).map(c => `${c.name} by Google DeepMind: ${c.repo} (revision ${c.revision}): ${c.licence}`).join('\n')}`);
  parts.push('The examiner’s voice is synthetic speech, made in advance with Kokoro-82M by hexgrad, voice bf_emma: https://huggingface.co/hexgrad/Kokoro-82M (Apache-2.0)');
  return `Software, fonts and models used by this site\n\n${parts.join(`\n\n${'='.repeat(72)}\n\n`)}\n`;
}

function site(): Plugin {
  let ending = '';
  return {
    name: 'site',
    closeBundle: { order: 'post', handler() { if (ending) console.log(ending); } }, // the last words in the build log
    configureServer(server) { // the dev server would rewrite these files, so hand them over as they are
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0]?.split('/engine/')[1];
        if (!name || !parts[name]) return next();
        res.setHeader('Content-Type', name.endsWith('wasm') ? 'application/wasm' : 'text/javascript');
        res.end(parts[name]);
      });
    },
    transformIndexHtml: { order: 'post', handler: (html, ctx) => (ctx.server ? html : html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${({ '/trial.html': trialCsp(HOSTS), '/trial-examiner.html': EXAMINER_CSP, '/trial-chat.html': chatCsp(HOSTS) } as Record<string, string>)[ctx.path] ?? APP_CSP}" />\n    <meta name="referrer" content="no-referrer" />`)) },
    writeBundle(options) {
      mkdirSync(`${options.dir}/engine`, { recursive: true });
      for (const [f, bytes] of Object.entries(parts)) writeFileSync(`${options.dir}/engine/${f}`, bytes);
      for (const f of readdirSync(`${options.dir}/assets`)) if (f.startsWith('ort-wasm')) rmSync(`${options.dir}/assets/${f}`); // a second copy that is never used
      const status = publish(`${options.dir}/models`); // no parts of a model that is not whole
      writeFileSync(`${options.dir}/third-party.txt`, notices(status.available));
      writeFileSync(`${options.dir}/_headers`, headersFile(HOSTS));
      for (const f of readdirSync(options.dir!, { recursive: true, encoding: 'utf8' })) if (statSync(`${options.dir}/${f}`).size > LIMIT) throw new Error(`${f} is over 25 MiB, which Cloudflare refuses`);
      ending = summary(status);
    },
  };
}

/** When this version was made: the date of its last commit, so that building the same thing twice gives the same files. */
function made(): string {
  try { return new Date(execFileSync('git', ['log', '-1', '--format=%cI'], { cwd: path('.'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()).toISOString(); } catch { return new Date().toISOString(); }
}
const builtMeta = /<meta name="built"[^>]*>/;

/** Where the build put a module, so that public/look.js can ask for it before the app does. */
function fileOf(bundle: Record<string, { type: string; fileName: string; facadeModuleId?: string | null }>, module: string): string {
  const found = Object.values(bundle).find(o => o.type === 'chunk' && o.facadeModuleId?.endsWith(module));
  if (!found) throw new Error(`No file was made of ${module}`);
  return found.fileName;
}

/** The app works offline: this writes its service worker, which stores the app's files and then the examiner's voice. */
function offline(fake: boolean): Plugin {
  return {
    name: 'offline', apply: 'build',
    transformIndexHtml: (html, ctx) => (ctx.path === '/index.html' ? html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta name="built" content="${made()}" />`).replace(/(<meta name="entrances" content=")([^"]+)/, (_, a: string, ways: string) => a + ways.split(' ').map(w => `${w}:${fileOf(ctx.bundle ?? {}, `/ui/entrances/${w}.tsx`)}`).join(' ')) : html),
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const sounds: Record<string, Uint8Array> = {}, folder = path('./public/audio/gese-7');
        if (fake) { // tests get a short tone for every line but these, to see what happens without
          for (const l of linesOf(fixture())) if (!/^(stop-2|task-2-prompt|.*-1-back)$/.test(l.id)) sounds[`audio/gese-7/${l.id}.mp3`] = readFileSync(path('./test/fixture/tone.mp3'));
          for (const [fileName, source] of Object.entries(sounds)) this.emitFile({ type: 'asset', fileName, source });
        } else if (existsSync(folder)) for (const f of readdirSync(folder).sort()) if (f.endsWith('.mp3')) sounds[`audio/gese-7/${f}`] = readFileSync(`${folder}/${f}`);
        // “/” only: Cloudflare redirects /index.html, and a browser does not accept a redirected page from a service worker.
        const own = filesOf(bundle, '/index.html'), extra = ['icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'look.js', 'turn-recorder.js'], hash = createHash('sha256');
        const page = bundle['index.html'];
        for (const f of own) { const o = bundle[f]!; hash.update(f).update(o.type === 'chunk' ? o.code : o.source); }
        for (const f of extra) hash.update(f).update(readFileSync(path(`./public/${f}`)));
        if (page?.type === 'asset') hash.update(String(page.source).replace(builtMeta, '')); // a new date alone is not a new version
        const sw = readFileSync(path('./src/app/sw.js'), 'utf8');
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(sw, hash.update(sw).digest('hex').slice(0, 12), ['', ...own, ...extra], sounds) });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const fake = mode === 'fixture' || mode === 'test'; // invented content, for tests only
  return {
    base: './',
    plugins: [site(), offline(fake)],
    resolve: { alias: { '#content': path(fake ? './test/fixture/content.ts' : './src/app/content.ts') } },
    define: { __ENGINE__: JSON.stringify(engine), __CHAT_ENGINE__: JSON.stringify(chatEngine) },
    worker: { format: 'es' },
    build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 2000, rollupOptions: { input: { index: path('./index.html'), trial: path('./trial.html'), examiner: path('./trial-examiner.html'), chat: path('./trial-chat.html') } } },
    test: { include: ['test/**/*.test.ts'] },
  };
});
