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
/** For a page that runs an engine: that needs WebAssembly, and its worker starts from a blob. */
const engineCsp = (hosts: string[]) => join({ ...COMMON, 'script-src': "'self' 'wasm-unsafe-eval'", 'media-src': 'blob:', 'connect-src': ["'self'", ...hosts].join(' '), 'worker-src': "'self' blob:" });

/** The examiner trial runs an engine too, but its models come from this site, so it contacts no other. */
export const EXAMINER_CSP = engineCsp([]);

/** The chat trial alone may also reach Hugging Face, for its two large models. Everything else comes from this site. */
export const chatCsp = engineCsp;

/**
 * The worker of the check, and that of the examiner that listens, may use WebAssembly and nothing else: no network, no other script, not even its own again.
 * With `'self'` for scripts it could start a second worker with a wider policy, or send a question mark part to this site with `import()`.
 * Do not add `worker-src 'none'`: WebKit applies it to the worker itself, which then does not start.
 */
export const CHECK_CSP = "default-src 'none'; script-src 'wasm-unsafe-eval'";

export const PAGE_PATHS = ['/', '/index.html'];
export const TEXT_PATHS = ['/privacy', '/privacy.html', '/terms', '/terms.html'];
/** Sent after every policy. It means something in a header only, not in the page itself. */
export const ONLY = "; frame-ancestors 'none'";

/** Cloudflare serves trial-examiner.html at /trial-examiner, and sends /trial-examiner.html there. */
export const EXAMINER_PATHS = ['/trial-examiner', '/trial-examiner.html'];
export const CHAT_PATHS = ['/trial-chat', '/trial-chat.html'];
export const CLOSED_PATHS = ['/check/*', '/examiner/*'];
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
${[...PAGE_PATHS.map(p => [p, PAGE_CSP]), ...TEXT_PATHS.map(p => [p, TEXT_CSP]), ...[...EXAMINER_PATHS, ...ENGINE_PATHS].map(p => [p, EXAMINER_CSP]), ...CHAT_PATHS.map(p => [p, chatCsp(hosts)]), ...CLOSED_PATHS.map(p => [p, CHECK_CSP])].map(([p, csp]) => `${p}\n  ! Content-Security-Policy\n  Content-Security-Policy: ${csp}${ONLY}\n${CLOSED_PATHS.includes(p!) ? '  Cache-Control: max-age=3600\n' : ''}`).join('')}`; // the last one lets a round start without a connection. The file's name changes with its content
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

/** What Cloudflare makes of public/_redirects, for the tests: the first rule for this address, which comes before any file. */
export function redirectFor(file: string, path: string): { to: string; status: number } | null {
  for (const l of file.split('\n')) { const [from, to, status] = l.trim().split(/\s+/); if (from === path && to) return { to, status: Number(status ?? 302) }; }
  return null;
}
