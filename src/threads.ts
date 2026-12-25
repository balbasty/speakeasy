/** Browsers allow several cores only on pages whose server sends isolation headers. Cloudflare does, because of dist/_headers. */
export const threads = () => (globalThis.crossOriginIsolated ? Math.min(4, Math.ceil((navigator.hardwareConcurrency || 1) / 2)) : 1);
