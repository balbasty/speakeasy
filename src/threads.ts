/** Browsers allow several cores only on pages whose server sends isolation headers. Cloudflare does; GitHub Pages cannot. */
export const threads = () => (globalThis.crossOriginIsolated ? Math.min(4, Math.ceil((navigator.hardwareConcurrency || 1) / 2)) : 1);
