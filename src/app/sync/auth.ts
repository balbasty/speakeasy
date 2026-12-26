/**
 * Google sign-in by full-page redirect, without any Google script. It asks for one permission: the app's own hidden
 * folder in Drive. The access token lasts about an hour and lives only in this module's memory.
 */
export const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const AUTHORISE = 'https://accounts.google.com/o/oauth2/v2/auth';
export const PENDING_KEY = 'speakeasy:sign-in';
const PENDING_MS = 10 * 60e3;

export const validClientId = (id: string) => /^\d{6,30}-[a-z0-9]{10,64}\.apps\.googleusercontent\.com$/.test(id);

/** What to do once Google sends the person back. */
export type Then = 'sync' | 'delete';
interface Pending { state: string; at: number; route: string; then: Then }
export type Reply =
  | { kind: 'token'; token: string; expiresAt: number; then: Then }
  | { kind: 'failed'; reason: 'denied' | 'scope' | 'mismatch' | 'other' }
  | { kind: 'stray' }; // nobody asked in this window. Perhaps another one did, which on an iPhone has its own storage

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface Place { hash: string; search: string; pathname: string }

const safeRoute = (x: unknown) => (typeof x === 'string' && /^#\/[\w\-/+.%]{0,300}$/.test(x) ? x : '#/settings');

/** Notes a one-time random value, then returns the address to go to. Call it only from a tap. */
export function beginSignIn(o: { clientId: string; redirectUri: string; box: Box; route: string; then: Then; choose?: boolean; hint?: string; now: number }): string {
  if (!validClientId(o.clientId)) throw new Error('No valid Google client ID');
  const state = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  const pending: Pending = { state, at: o.now, route: safeRoute(o.route), then: o.then };
  o.box.setItem(PENDING_KEY, JSON.stringify(pending));
  const q = new URLSearchParams({ client_id: o.clientId, redirect_uri: o.redirectUri, response_type: 'token', scope: SCOPE, include_granted_scopes: 'false', state });
  if (o.choose) q.set('prompt', 'select_account');
  else if (o.hint) q.set('login_hint', o.hint); // already checked by readAccount
  return `${AUTHORISE}?${q}`;
}

function takePending(box: () => Box, now: number): Pending | null {
  try {
    const raw = box().getItem(PENDING_KEY);
    box().removeItem(PENDING_KEY); // single use, whatever happens next
    const p = JSON.parse(raw ?? 'null') as Partial<Pending> | null;
    if (!p || typeof p.state !== 'string' || !/^[0-9a-f]{64}$/.test(p.state) || typeof p.at !== 'number' || now < p.at || now - p.at > PENDING_MS) return null;
    return { state: p.state, at: p.at, route: safeRoute(p.route), then: p.then === 'delete' ? 'delete' : 'sync' };
  } catch { return null; }
}

const isAsked = (box: () => Box) => { try { return box().getItem(PENDING_KEY) !== null; } catch { return false; } };

const MARKS = ['access_token', 'id_token', 'code', 'error', 'state'];

/**
 * Looks at the address the page was opened with. Anything shaped like a sign-in reply is removed from it straight away.
 * It is acted on only if this tab asked for one, recently, and the one-time value matches.
 */
export function takeReply(place: Place, clean: (path: string) => void, box: () => Box, now: number): Reply | null {
  const inApp = place.hash === '' || place.hash.startsWith('#/');
  const hash = new URLSearchParams(inApp ? '' : place.hash.slice(1)), query = new URLSearchParams(place.search);
  const has = (p: URLSearchParams) => MARKS.some(m => p.has(m));
  if (!has(hash) && !has(query)) return null;
  clean(place.pathname + (inApp ? place.hash : '')); // before anything that could fail
  const asked = isAsked(box), pending = takePending(box, now);
  if (!asked && !has(hash)) return null; // `?state=` or `?code=`: Google answers behind the #, so this is somebody else's link and says nothing about a sign-in
  if (!pending) return asked ? { kind: 'failed', reason: 'mismatch' } : { kind: 'stray' };
  clean(place.pathname + pending.route);
  const one = (k: string) => { const all = hash.getAll(k); return all.length === 1 ? all[0]! : ''; };
  if (one('state') !== pending.state) return { kind: 'failed', reason: 'mismatch' };
  if (hash.has('error')) return { kind: 'failed', reason: one('error') === 'access_denied' ? 'denied' : 'other' };
  const token = one('access_token'), life = Number(one('expires_in'));
  if (!/^[\w\-.~+/]{10,4096}=*$/.test(token) || one('token_type').toLowerCase() !== 'bearer' || !Number.isInteger(life) || life < 1 || life > 86400) return { kind: 'failed', reason: 'other' };
  if (!one('scope').split(' ').includes(SCOPE)) return { kind: 'failed', reason: 'scope' };
  return { kind: 'token', token, expiresAt: now + life * 1000, then: pending.then };
}

/** The only place a token is kept. Not exported anywhere else, not serialisable by accident. */
export class TokenBox {
  #token: string | null = null;
  #until = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private onGone: () => void = () => {}) {}
  set(token: string, expiresAt: number, now = Date.now()) {
    this.drop();
    this.#token = token;
    this.#until = expiresAt - 60e3; // a minute early, so a request never starts with a token about to lapse
    this.#timer = setTimeout(() => { this.drop(); this.onGone(); }, Math.max(0, this.#until - now));
  }
  get(now = Date.now()): string | null {
    if (this.#token && now >= this.#until) this.drop();
    return this.#token;
  }
  drop() { this.#token = null; clearTimeout(this.#timer); }
}
