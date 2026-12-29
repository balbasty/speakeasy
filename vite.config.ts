import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { runnerImport, type Plugin } from 'vite';
import './scripts/switch.ts'; // before src/config.ts
import { EXAMINER_ANSWERS, MODEL_FILE_HOSTS, MODEL_HOST, SOUND_CHECK } from './src/config.ts';
import { withAnswers, withCheck, withListening } from './scripts/check-parts.ts';
import { chatCsp, CHECK_CSP, EXAMINER_CSP, headersFile, PAGE_CSP } from './scripts/headers.ts';
import { licences, packagesOf, thirdParty, uncredited } from './scripts/credits.ts';
import { publish, summary } from './scripts/models.ts';
import { filesOf, packName, packOf, print, worker } from './scripts/worker.ts';
import { PEOPLE } from './scripts/audio-lines.ts';
import { ENGINE_VERSION } from './src/check/lazy.ts';
import { ALL } from './src/app/lib/exams.ts';
import { linesOf, type Exam } from './src/app/lib/types.ts';
import type { Offers } from './src/app/examiner/voice.ts';
import { clipsOf, type General } from './src/app/general/types.ts';
import { FAKE, general as spokenOnly } from './test/fixture/content.ts';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const HOSTS = [new URL(MODEL_HOST).origin, ...MODEL_FILE_HOSTS]; // for the chat trial only

/** Cloudflare refuses files over 25 MiB, and some engine files are larger. So the engine is served in parts, which the worker joins and checks. */
const LIMIT = 25 * 1024 * 1024, PART = 16 * 1024 * 1024;
const fromPackage = (f: string) => readFileSync(path(`./node_modules/${f}`));
const parts: Record<string, Buffer> = {};
const installed = (JSON.parse(String(fromPackage('onnxruntime-web/package.json'))) as { version: string }).version;
if (installed !== ENGINE_VERSION) throw new Error(`onnxruntime-web is now ${installed}. The check of sounds reads the weights in a way that was tried with ${ENGINE_VERSION} only: see src/check/lazy.ts`);
/** Cuts one engine file into parts, and says what the whole must be. */
function cut(wasm: Buffer, name: string): { wasm: string[]; check: [number, string] } {
  const names: string[] = [];
  for (let at = 0; at < wasm.length; at += PART) {
    names.push(`${name}.${names.length}.wasm`);
    parts[names.at(-1)!] = wasm.subarray(at, at + PART);
  }
  return { wasm: names, check: [wasm.length, createHash('sha256').update(wasm).digest('hex')] };
}
const ORT = 'ort-wasm-simd-threaded';
parts[`${ORT}.mjs`] = fromPackage(`onnxruntime-web/dist/${ORT}.mjs`);
// Browsers may keep the policy of a stored file when its content is the same, so a new policy means a new address.
const engine = { mjs: `${ORT}.mjs?${createHash('sha256').update(EXAMINER_CSP).digest('hex').slice(0, 8)}`, ...cut(fromPackage(`onnxruntime-web/dist/${ORT}.wasm`), ORT) };
/** The engine of the large models, for the chat trial. `older` is for browsers that cannot pause WebAssembly, such as Safari 26. */
const chatEngine = Object.fromEntries(Object.entries({ fast: 'litertlm_wasm_internal', plain: 'litertlm_wasm_compat_internal', older: 'litertlm_wasm_compat_asyncify_internal' }).map(([kind, name]) => {
  parts[`${name}.js`] = fromPackage(`@litert-lm/core/wasm/${name}.js`);
  return [kind, { js: `${name}.js`, ...cut(fromPackage(`@litert-lm/core/wasm/${name}.wasm`), name) }];
}));

const TEXTS = 'virtual:licences';
/** The texts of the credits page, in a file of their own. The build stops if it holds a package that src/credits.ts does not name. */
function credits(): Plugin {
  return {
    name: 'credits',
    resolveId: id => (id === TEXTS ? `\0${TEXTS}` : undefined),
    load: id => (id === `\0${TEXTS}` ? `export default JSON.parse(${JSON.stringify(JSON.stringify(licences()))})` : undefined),
    generateBundle(_, bundle) {
      const modules = Object.values(bundle).flatMap(o => (o.type === 'chunk' ? Object.keys(o.modules) : o.originalFileNames)), missing = uncredited(packagesOf(modules));
      if (missing.length) this.error(`These packages are in the site but not in src/credits.ts: ${missing.join(', ')}`);
    },
  };
}

/** The workers that have a policy of their own get a folder of their own, by the name of their file: see CLOSED_PATHS. */
const CLOSED: Record<string, string> = { checker: 'check', listener: 'examiner' };
/**
 * They may load no other script, so each must be one file. The examiner's holds Transformers.js, which asks for the engine for graphics chips. That one brings a
 * script of its own, so it gets the one for the processor, which the check has too.
 */
function closed(): Plugin {
  let examiner = false;
  return {
    name: 'closed', enforce: 'pre',
    buildStart({ input }) { examiner = JSON.stringify(input).includes('/src/examiner/listener.ts'); },
    resolveId(id, from) { return examiner && id === 'onnxruntime-web/webgpu' ? this.resolve('onnxruntime-web/wasm', from) : null; },
    generateBundle(_, bundle) {
      const files = Object.values(bundle).filter(o => o.type === 'chunk'), own = files.find(f => Object.values(CLOSED).some(d => f.fileName.startsWith(`${d}/`)));
      if (own && (files.length > 1 || own.imports.length || own.dynamicImports.length)) this.error(`${own.fileName} must be one file, but it needs ${[...own.imports, ...own.dynamicImports, ...files.filter(f => f !== own).map(f => f.fileName)].join(', ')}`);
    },
  };
}

function site(listens: boolean, reads: boolean, writes: boolean): Plugin {
  /** What there is of LanguageCert General, in the description of the site and in the terms. */
  const hereNow = (html: string) => { if (!html.includes('(only the speaking for now)') && /LanguageCert General/.test(html)) throw new Error('The words about LanguageCert General are not as expected'); return html.replace('(only the speaking for now)', writes ? '(all four skills)' : reads ? '(speaking, listening and reading for now, and no writing yet)' : listens ? '(only the speaking and the listening for now)' : '$&'); };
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
    transformIndexHtml: { order: 'post', handler: (html, ctx) => (ctx.server ? html : hereNow(html).replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${({ '/trial-examiner.html': EXAMINER_CSP, '/trial-chat.html': chatCsp(HOSTS) } as Record<string, string>)[ctx.path] ?? PAGE_CSP}" />\n    <meta name="referrer" content="no-referrer" />`)) },
    writeBundle(options) {
      mkdirSync(`${options.dir}/engine`, { recursive: true });
      for (const [f, bytes] of Object.entries(parts)) writeFileSync(`${options.dir}/engine/${f}`, bytes);
      for (const f of readdirSync(`${options.dir}/assets`)) if (f.startsWith('ort-wasm')) rmSync(`${options.dir}/assets/${f}`); // a second copy that is never used
      const notice = `${options.dir}/privacy.html`; writeFileSync(notice, withListening(withAnswers(withCheck(readFileSync(notice, 'utf8'), SOUND_CHECK), EXAMINER_ANSWERS), listens));
      const terms = `${options.dir}/terms.html`; writeFileSync(terms, hereNow(withAnswers(readFileSync(terms, 'utf8'), EXAMINER_ANSWERS)));
      const status = publish(`${options.dir}/models`); // no parts of a model that is not whole
      writeFileSync(`${options.dir}/third-party.txt`, thirdParty());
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

/** Where the build put a module, so that it can be asked for before the app does. */
function fileOf(bundle: Record<string, { type: string; fileName: string; moduleIds?: string[] }>, module: string): string {
  const found = Object.values(bundle).find(o => o.type === 'chunk' && o.moduleIds?.some(m => m.endsWith(module)));
  if (!found) throw new Error(`No file was made of ${module}`);
  return found.fileName;
}

type Bundle = Record<string, { type: string; fileName: string; moduleIds?: string[]; imports?: string[]; viteMetadata?: { importedCss: Set<string> }; code?: string; source?: string | Uint8Array }>;
/** A file with everything that it imports at once. */
function withImports(bundle: Bundle, file: string, out = new Set<string>()): Set<string> {
  if (out.has(file)) return out;
  out.add(file);
  for (const f of bundle[file]?.imports ?? []) if (bundle[f]) withImports(bundle, f, out);
  return out;
}
/**
 * What early.js can ask for side by side with the app's own file, as name:file:bytes: what every page needs (`start`), each exam, sync, the content of
 * the general practice, all the other pages (`rest`), and the fonts of the first page. The bytes are for the bar that shows how much has come.
 */
function partsOf(bundle: Bundle, page: string): string {
  const start = new Set([...page.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map(m => m[1]!)), size = (f: string) => Buffer.byteLength(bundle[f]!.code ?? bundle[f]!.source ?? ''), out = [...start].map(f => `start:${f}:${size(f)}`);
  const add = (name: string, module: RegExp) => { const c = Object.values(bundle).find(o => o.type === 'chunk' && o.moduleIds?.some(m => module.test(m))); if (!c) throw new Error(`No file was made of ${module}`); for (const f of withImports(bundle, c.fileName)) if (!start.has(f)) out.push(`${name}:${f}:${size(f)}`); };
  for (const { id } of ALL) add(`exam-${id}`, new RegExp(`/(content|fixture)/${id}(-spoken|-heard|-read)?\\.(json|ts)$`));
  add('sync', /\/src\/app\/sync\/Sync\.tsx$/); add('general', /\/src\/app\/general\/known\.ts$/); add('rest', /\/src\/app\/rest\.tsx$/);
  for (const f of Object.keys(bundle)) if (/\/(cabin-latin-wght|young-serif-latin-400)-normal-[\w-]+\.woff2$/.test(f)) out.push(`font:${f}:${size(f)}`);
  return out.join(' ');
}
/** public/look.js and the panel behind it, in one file with a name of its own, so that a page never meets that of another version. */
async function early(): Promise<string> {
  const { module } = await runnerImport<typeof import('./scripts/drawings.ts')>(path('./scripts/drawings.ts'), { configFile: false, logLevel: 'error' }), read = (f: string) => readFileSync(path(f), 'utf8');
  return `${read('./public/look.js')}\n${read('./src/app/early.js').replace('__DRAWINGS__', () => JSON.stringify(module.packed(module.drawings())))}`;
}

/** Words that say that a module may read the address or the storage. */
const PRIVATE = /\b(localStorage|sessionStorage|indexedDB|cookie|location|history|navigation|referrer|documentURI|baseURI|document\.URL|performance\.getEntries\w*|PerformanceObserver)\b/;
/** The address of one of our own files. What follows the # is not part of it. */
const OWN_FILE = /new URL\('\.\/[\w.-]+', document\.baseURI\)/g;
/**
 * Whatever runs before src/app/boot.ts can still see a reply from Google in the address: the files that the app's own file imports, and what comes before
 * it in that file. The build stops if one of these modules has a word of PRIVATE in it. This is a tripwire for mistakes, not a proof: it reads words, not
 * what the code does, and it trusts the packages.
 */
function firstOf(bundle: Record<string, { type: string; fileName: string; moduleIds?: string[]; imports?: string[] }>): void {
  const app = fileOf(bundle, '/src/app/boot.ts'), before = new Set<string>(), add = (f: string) => { for (const g of bundle[f]?.imports ?? []) if (g !== app && !before.has(g)) { before.add(g); add(g); } };
  add(app);
  const own = bundle[app]!.moduleIds!, first = [...[...before].flatMap(f => bundle[f]?.moduleIds ?? []), ...own.slice(0, own.findIndex(m => m.endsWith('/src/app/boot.ts')))];
  for (const m of first) {
    const file = m.split('?')[0]!; // the same file under another name
    if (file.includes('/node_modules/') || file.startsWith('\0')) continue;
    const word = PRIVATE.exec(readFileSync(file, 'utf8').replace(OWN_FILE, ''))?.[0];
    if (word) throw new Error(`${m} would run before src/app/boot.ts, and it has the word “${word}”`);
  }
}

/** Tests get only these people, for this exam: a short tone for each line. */
const FAKE_PACKS: Record<string, string[]> = { 'gese-5': ['george', 'callum', 'megan'] };
/** The sounds of other people who can be the examiner, by exam and person, and in each by the name of the file. Whoever has a folder with sounds in it is offered, and nobody else. */
function packs(fake: boolean): Record<string, Record<string, Record<string, Uint8Array>>> {
  const of = (exam: string, person: string): Record<string, Uint8Array> => {
    if (fake) return FAKE_PACKS[exam]?.includes(person) ? Object.fromEntries(linesOf(FAKE[exam]!()).map(l => [`${l.id}.mp3`, readFileSync(path('./test/fixture/tone.mp3'))])) : {};
    const folder = path(`./public/audio/people/${person}/${exam}`);
    return existsSync(folder) ? Object.fromEntries(readdirSync(folder).sort().filter(f => f.endsWith('.mp3')).map(f => [f, readFileSync(`${folder}/${f}`)])) : {};
  };
  return Object.fromEntries(ALL.flatMap(({ id }) => { const some = PEOPLE.slice(1).map(p => [p.id, of(id, p.id)] as const).filter(([, sounds]) => Object.keys(sounds).length); return some.length ? [[id, Object.fromEntries(some)]] : []; }));
}
/** What the page has to know about them: see src/app/examiner/voice.ts. */
function offers(all: ReturnType<typeof packs>, fake: boolean): Offers {
  return Object.fromEntries(Object.entries(all).map(([id, of]) => {
    const exam = fake ? FAKE[id]!() : JSON.parse(readFileSync(path(`./content/${id}.json`), 'utf8')) as Exam, lines = linesOf(exam);
    return [id, { sample: lines[0]!.id, people: Object.fromEntries(Object.entries(of).map(([person, sounds]) => [person, { size: Object.values(sounds).reduce((n, b) => n + b.length, 0), usual: lines.filter(l => !sounds[`${l.id}.mp3`]).map(l => l.id) }])) }];
  }));
}

/** The app works offline: this writes its service worker, which stores the app's files and then the examiner's voice. */
function offline(fake: boolean, listens: boolean, people: ReturnType<typeof packs>): Plugin {
  let first = '';
  return {
    name: 'offline', apply: 'build',
    async buildStart() { first = await early(); },
    transformIndexHtml: (html, ctx) => (ctx.path === '/index.html' ? html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta name="built" content="${made()}" />`).replace(/(<meta name="entrances" content=")([^"]+)/, (_, a: string, ways: string) => a + ways.split(' ').map(w => `${w}:${fileOf(ctx.bundle ?? {}, `/ui/entrances/${w}.tsx`)}`).join(' ')) : html),
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        firstOf(bundle);
        const start = bundle['index.html'], look = `assets/look-${createHash('sha256').update(first).digest('base64url').slice(0, 8)}.js`;
        if (start?.type === 'asset') {
          const html = String(start.source), app = /<script type="module" crossorigin src="(\.\/assets\/[^"]+)"/.exec(html)?.[1], tag = /<script\s+src="\.\/look\.js"><\/script>/;
          if (!app || !tag.test(html)) throw new Error('index.html does not have the scripts that were expected');
          this.emitFile({ type: 'asset', fileName: look, source: first });
          // A file that the browser is told to fetch says when it has come, and the app's own script only when it has run.
          const full = html.replace(tag, `<script src="./${look}"></script>`).replace('<script type="module"', `<link rel="modulepreload" crossorigin href="${app}">\n    <script type="module"`);
          start.source = full.replace(/(\n\s*)(<meta name="entrances")/, (_, gap: string, meta: string) => `${gap}<meta name="parts" content="${partsOf(bundle as Bundle, full.replace(`./${look}`, ''))}" />${gap}${meta}`);
        }
        const voices: Record<string, Record<string, Uint8Array>> = {};
        for (const { id } of ALL) {
          const sounds: Record<string, Uint8Array> = voices[id] = {}, folder = path(`./public/audio/${id}`);
          if (fake) { // tests get a short tone for every line but these, to see what happens without
            for (const l of linesOf(id === 'languagecert-general' && !listens ? spokenOnly() : FAKE[id]!())) if (!/^(stop-2|task-2-prompt|.*-1-back)$/.test(l.id)) sounds[`audio/${id}/${l.id}.mp3`] = readFileSync(path('./test/fixture/tone.mp3'));
            for (const [fileName, source] of Object.entries(sounds)) this.emitFile({ type: 'asset', fileName, source });
          } else if (existsSync(folder)) for (const f of readdirSync(folder).sort()) if (f.endsWith('.mp3')) sounds[`audio/${id}/${f}`] = readFileSync(`${folder}/${f}`);
        }
        const others = Object.fromEntries(Object.entries(people).flatMap(([exam, of]) => Object.entries(of).map(([person, sounds]) => {
          if (fake) for (const [f, source] of Object.entries(sounds)) this.emitFile({ type: 'asset', fileName: `audio/people/${person}/${exam}/${f}`, source });
          const usual = Object.keys(voices[exam]!).map(p => p.slice(`audio/${exam}/`.length)); // a made-up exam leaves some sounds out, and then they are in no list
          return [packName(exam, person), packOf(usual, fake ? Object.fromEntries(Object.entries(sounds).filter(([f]) => usual.includes(f))) : sounds)];
        })));
        const more: Record<string, Uint8Array> = {}, general = JSON.parse(readFileSync(path('./content/general.json'), 'utf8')) as General;
        for (const { id } of clipsOf(general)) if (existsSync(path(`./public/audio/general/${id}.mp3`))) more[`audio/general/${id}.mp3`] = readFileSync(path(`./public/audio/general/${id}.mp3`));
        // “/” only: Cloudflare redirects /index.html, and a browser does not accept a redirected page from a service worker.
        const own = filesOf(bundle, '/index.html').filter(f => (SOUND_CHECK || !f.startsWith('check/')) && (EXAMINER_ANSWERS || !f.startsWith('examiner/'))).concat(look), extra = ['icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'turn-recorder.js'], prints: Record<string, string> = {}, hash = createHash('sha256');
        const page = bundle['index.html'];
        const note = (f: string, bytes: string | Uint8Array) => { prints[f] = print(bytes); hash.update(f).update(bytes); };
        for (const f of own) { const o = bundle[f]; note(f, f === look ? first : o!.type === 'chunk' ? o!.code : (o as { source: string | Uint8Array }).source); }
        for (const f of extra) note(f, readFileSync(path(`./public/${f}`)));
        if (page?.type === 'asset') hash.update(String(page.source).replace(builtMeta, '')); // a new date alone is not a new version
        hash.update(headersFile(HOSTS)); // the stored page keeps the headers that it came with
        const sw = readFileSync(path('./src/app/sw.js'), 'utf8');
        const version = hash.update(sw).digest('hex').slice(0, 12);
        if (page?.type === 'asset') page.source = String(page.source).replace(builtMeta, m => `${m}\n    <meta name="version" content="${version}" />`); // the worker tells by it whether a page is of its version
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(sw, version, ['', ...own, ...extra], voices, more, prints, others) });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const fake = mode === 'fixture' || mode === 'test'; // invented content, for tests only
  /** Whether the exam has a listening, a reading and a writing, from the content itself: see src/config.ts. */
  const real = JSON.parse(readFileSync(path('./content/languagecert-general.json'), 'utf8')) as object, listens = fake ? process.env['MARKED_LISTENING'] !== 'off' : 'heard' in real;
  const reads = listens && (fake ? process.env['MARKED_READING'] !== 'off' : 'paper' in real), writes = reads && (fake ? process.env['MARKED_WRITING'] !== 'off' : 'sources' in real), people = packs(fake);
  return {
    base: './',
    plugins: [credits(), site(listens, reads, writes), offline(fake, listens, people)],
    resolve: { alias: fake ? [...(writes ? [] : [{ find: '#content/languagecert-general', replacement: path(`./test/fixture/languagecert-general-${reads ? 'read' : listens ? 'heard' : 'spoken'}.ts`) }]), { find: /^#content\/(.+)$/, replacement: `${path('./test/fixture/')}$1.ts` }] : [] /* the real ones: `imports` in package.json */ },
    define: { __PACKS__: JSON.stringify(offers(people, fake)), __MARKED_LISTENING__: JSON.stringify(listens), __MARKED_READING__: JSON.stringify(reads), __MARKED_WRITING__: JSON.stringify(writes), __SOUND_CHECK__: JSON.stringify(SOUND_CHECK), __EXAMINER_ANSWERS__: JSON.stringify(EXAMINER_ANSWERS), __ENGINE__: JSON.stringify(engine), __CHAT_ENGINE__: JSON.stringify(chatEngine), __CHECK_POLICY__: JSON.stringify(createHash('sha256').update(CHECK_CSP).digest('hex').slice(0, 8)) },
    worker: { format: 'es', plugins: () => [closed(), credits()], rolldownOptions: { output: { entryFileNames: f => `${CLOSED[f.name] ?? 'assets'}/[name]-[hash].js` } } },
    build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 2000, rollupOptions: { input: { index: path('./index.html'), examiner: path('./trial-examiner.html'), chat: path('./trial-chat.html'), ...(fake && { listener: path('./test/fixture/listener.html') }) } } },
    test: { include: ['test/**/*.test.ts'], testTimeout: 60_000 }, // the build machine of Cloudflare can be several times slower than ours
  };
});
