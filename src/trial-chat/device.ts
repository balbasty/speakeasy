import { isPhoneOrTablet } from '../pool.ts';

/** What the browser says about the graphics chip. Browsers hide the exact chip. */
export type Graphics = Record<string, string | number | boolean>;
export type Looked = { ok: true; graphics: Graphics; warnings: string[] } | { ok: false; why: string };
interface Browser { userAgent: string; maxTouchPoints?: number; deviceMemory?: number; gpu?: { requestAdapter(o?: { powerPreference: 'high-performance' }): Promise<Adapter | null> } }
interface Adapter { features: { has(f: string): boolean }; limits: { maxBufferSize?: number; maxStorageBufferBindingSize?: number }; info?: { vendor?: string; architecture?: string; description?: string; isFallbackAdapter?: boolean } }

export const COMPUTERS_ONLY = 'This page is for computers only. The models are too large for phones and tablets. Nothing has been loaded.';
const UPDATE = 'Try a new version of Chrome or Edge, or Safari 26 or later.';
/** Whether this page can work here. On a phone or tablet it stops before asking the browser for anything. */
export async function look(n: Browser): Promise<Looked> {
  if (isPhoneOrTablet(n)) return { ok: false, why: COMPUTERS_ONLY };
  if (!n.gpu) return { ok: false, why: `This browser does not let pages use the graphics chip (WebGPU), and the models need it. ${UPDATE}` };
  let a: Adapter | null;
  try { a = await n.gpu.requestAdapter({ powerPreference: 'high-performance' }); } catch { a = null; }
  if (!a) return { ok: false, why: `The browser found no graphics chip that this page may use, and the models need one. ${UPDATE} If that does not help, check that “graphics acceleration” is on in the browser’s settings.` };
  const { vendor = '', architecture = '', description = '', isFallbackAdapter = false } = a.info ?? {}, half = a.features.has('shader-f16'), memory = n.deviceMemory;
  return {
    ok: true,
    graphics: { vendor, architecture, description, fallback: isFallbackAdapter, halfPrecision: half, maxBufferSize: a.limits.maxBufferSize ?? 0, maxBinding: a.limits.maxStorageBufferBindingSize ?? 0 },
    warnings: [
      ...(isFallbackAdapter ? ['The browser is using the processor in place of the graphics chip. A reply would take minutes.'] : []),
      ...(half ? [] : ['This browser lacks a feature (16-bit numbers on the graphics chip) that the models are made for. They may fail, or need twice the memory. Chrome, Edge and Safari 26 have it on a Mac.']),
      ...(memory !== undefined && memory < 8 ? [`The browser says that this computer has about ${memory} GB of memory. That is not enough.`] : []),
    ],
  };
}

/** How much this site may still save, in bytes, or null if the browser does not say. */
export async function room(): Promise<number | null> {
  try { const { quota, usage = 0 } = await navigator.storage.estimate(); return quota === undefined ? null : Math.max(0, quota - usage); } catch { return null; }
}
