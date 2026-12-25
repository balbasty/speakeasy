/** On iPhones and iPads the engine starts without helper threads: slower, but fewer things can go wrong there. Set to false to use several. */
const ONE_ON_IOS = true;
type Browser = { userAgent: string; maxTouchPoints?: number; hardwareConcurrency?: number };
const isIOS = (n: Browser) => /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && (n.maxTouchPoints ?? 0) > 1); // an iPad says it is a Mac
/** Phones have little memory, so they get the smallest model unless the learner chooses another. */
export const isPhone = (userAgent: string) => /iPhone|iPod|Android.*Mobile/.test(userAgent);
/** Browsers allow several cores only on pages whose server sends isolation headers. Cloudflare does, because of dist/_headers. */
export const threads = (n: Browser = navigator, isolated = globalThis.crossOriginIsolated) => (isolated && !(ONE_ON_IOS && isIOS(n)) ? Math.min(4, Math.ceil((n.hardwareConcurrency || 1) / 2)) : 1);
