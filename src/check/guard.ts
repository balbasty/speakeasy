/**
 * The first thing that runs in the worker, before the engine. It takes away what the worker never needs, and tests what the policy must refuse.
 * The policy sent with the worker's file has no say about the browser's storage, so that is taken away here.
 */
const GLOBAL = ['caches', 'indexedDB', 'BroadcastChannel', 'Worker', 'SharedWorker', 'fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'importScripts'];
const NAVIGATOR = ['storage', 'serviceWorker', 'locks', 'storageBuckets', 'sendBeacon'];

const ask = globalThis.fetch?.bind(globalThis), run = globalThis.eval;
/** Removes a name from an object and from everything it inherits from. */
function remove(from: object, names: string[]) {
  for (let o: object | null = from; o; o = Object.getPrototypeOf(o) as object | null) for (const n of names) if (Object.hasOwn(o, n)) try { delete (o as Record<string, unknown>)[n]; } catch { /* it is counted below */ }
}
remove(globalThis, GLOBAL);
remove(navigator, NAVIGATOR);
/** What could not be removed. */
const left = [...GLOBAL.filter(n => n in globalThis), ...NAVIGATOR.filter(n => n in navigator)];

/** How much memory the engine has asked for. The page cannot see this in any browser. */
const memories: WebAssembly.Memory[] = [], Memory = WebAssembly.Memory;
WebAssembly.Memory = class extends Memory { constructor(d: WebAssembly.MemoryDescriptor) { super(d); memories.push(this); } };
export const heapMB = () => Math.round(memories.reduce((n, m) => n + m.buffer.byteLength, 0) / 1e6);

/** Code from outside this one file: from text, and the site's own service worker, which does nothing here. The builder must leave these addresses alone. */
const loaded = [`data:text/javascript,1`, new URL('../sw.js', location.href).href];
const shut = async (address: string) => { try { await import(/* @vite-ignore */ address); return false; } catch { return true; } };
const refused = async (address: string) => { try { await ask(address); return false; } catch { return true; } };
/** True for each thing that did not work, as it should be. The first address needs no connection, so being offline cannot pass for being safe. */
export async function test() {
  let text = false;
  try { run('1'); } catch { text = true; }
  const [data, site, ...code] = await Promise.all([refused('data:,x'), refused(location.href), ...loaded.map(shut)]);
  return { network: data! && site!, text: text && code.every(Boolean), left };
}
