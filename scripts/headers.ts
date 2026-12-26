/** The security policies, and the file from which Cloudflare Pages reads which headers to send. */
type Policy = Record<string, string>;
const COMMON: Policy = { 'default-src': "'none'", 'script-src': "'self'", 'style-src': "'self'", 'img-src': "'self'", 'font-src': "'self'", 'object-src': "'none'", 'base-uri': "'none'", 'form-action': "'none'" };
const join = (p: Policy) => Object.entries(p).map(([k, v]) => `${k} ${v}`).join('; ');

const app = (hosts: string[]) => join({ ...COMMON, 'media-src': "'self' blob:", 'connect-src': ["'self'", ...hosts].join(' '), 'manifest-src': "'self'", 'worker-src': "'self'" });
/** For every file without a rule of its own, the service worker included: this site only. */
export const APP_CSP = app([]);
/** Optional sync: the copy in the learner's own Google Drive, and ending the app's access. Signing in is a visit to Google's own page, so it needs no entry. */
export const SYNC_HOSTS = ['https://www.googleapis.com', 'https://oauth2.googleapis.com'];
/** The page of the app, and nothing else, may also reach these two. */
export const PAGE_CSP = app(SYNC_HOSTS);
/** The privacy notice and the terms: text and one style sheet. */
export const TEXT_CSP = "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";
/** Only the trial page may also reach the site with the speech models. Its engine needs WebAssembly, and its worker starts from a blob. */
export const trialCsp = (hosts: string[]) => join({ ...COMMON, 'script-src': "'self' 'wasm-unsafe-eval'", 'media-src': 'blob:', 'connect-src': ["'self'", ...hosts].join(' '), 'worker-src': "'self' blob:" });

/** The examiner trial runs an engine too, but its models come from this site, so it contacts no other. */
export const EXAMINER_CSP = trialCsp([]);

/** The chat trial gets its two large models from Hugging Face, and everything else from this site. */
export const chatCsp = trialCsp;

/** The check trial fetches a model from Hugging Face, but cannot run it: only its worker can. */
export const checkPageCsp = (hosts: string[]) => join({ ...COMMON, 'media-src': 'blob:', 'connect-src': ["'self'", ...hosts].join(' '), 'worker-src': "'self'" });
/**
 * The worker of the check may use WebAssembly and nothing else: no network, no other script, not even its own again.
 * With `'self'` for scripts it could start a second worker with a wider policy, or send a question mark part to this site with `import()`.
 * Do not add `worker-src 'none'`: WebKit applies it to the worker itself, which then does not start.
 */
export const CHECK_CSP = "default-src 'none'; script-src 'wasm-unsafe-eval'";

export const PAGE_PATHS = ['/', '/index.html'];
export const TEXT_PATHS = ['/privacy', '/privacy.html', '/terms', '/terms.html'];
/** Sent after every policy. It means something in a header only, not in the page itself. */
export const ONLY = "; frame-ancestors 'none'";

/** Cloudflare serves trial.html at /trial, and sends /trial.html there. */
export const TRIAL_PATHS = ['/trial', '/trial.html'];
export const EXAMINER_PATHS = ['/trial-examiner', '/trial-examiner.html'];
export const CHAT_PATHS = ['/trial-chat', '/trial-chat.html'];
export const CHECK_PAGE_PATHS = ['/trial-check', '/trial-check.html'];
export const CHECK_PATHS = ['/check/*'];
/** The engine's helper threads are workers started from its own file, so they follow the policy of that file. Safari then refuses WebAssembly unless it is allowed here too. */
export const ENGINE_PATHS = ['/engine/*'];
/**
 * Cloudflare applies every rule that matches, and joins two values of one header with a comma. For a policy that means both
 * apply at once, which would cut the trial pages off. So their rules first take the app's policy away (`!`), then set their own.
 * If that ever stopped working, the trials and sync would break, and the app would only be stricter than it is.
 */
export function headersFile(hosts: string[]): string {
  return `/*
  Content-Security-Policy: ${APP_CSP}${ONLY}
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: microphone=(self), camera=(), geolocation=(), display-capture=(), payment=(), usb=(), serial=(), hid=(), midi=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
${[...PAGE_PATHS.map(p => [p, PAGE_CSP]), ...TEXT_PATHS.map(p => [p, TEXT_CSP]), ...TRIAL_PATHS.map(p => [p, trialCsp(hosts)]), ...[...EXAMINER_PATHS, ...ENGINE_PATHS].map(p => [p, EXAMINER_CSP]), ...CHAT_PATHS.map(p => [p, chatCsp(hosts)]), ...CHECK_PAGE_PATHS.map(p => [p, checkPageCsp(hosts)]), ...CHECK_PATHS.map(p => [p, CHECK_CSP])].map(([p, csp]) => `${p}\n  ! Content-Security-Policy\n  Content-Security-Policy: ${csp}${ONLY}\n${CHECK_PATHS.includes(p!) ? '  Cache-Control: max-age=3600\n' : ''}`).join('')}`; // the last one lets a round start without a connection. The file's name changes with its content
}

/** What Cloudflare makes of such a file, for the tests: every matching rule in order, `!` first, then joining what is set twice. */
export function headersFor(file: string, path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const block of file.split(/^(?=\/)/m).filter(Boolean)) {
    const [rule = '', ...lines] = block.trimEnd().split('\n').map(l => l.trim());
    if (!new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace('*', '.*')}$`).test(path)) continue;
    for (const l of lines) if (l.startsWith('!')) delete out[l.slice(1).trim().toLowerCase()];
    for (const l of lines) {
      if (l.startsWith('!')) continue;
      const at = l.indexOf(':'), name = l.slice(0, at).trim().toLowerCase(), value = l.slice(at + 1).trim();
      out[name] = name in out ? `${out[name]}, ${value}` : value;
    }
  }
  return out;
}
