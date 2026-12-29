/** Text to sounds, sentence by sentence. A sign ends each part of a sentence. */
export type Sounds = (sentence: string) => string;
interface Espeak { memory: WebAssembly.Memory; _initialize(): void; start(): number; room(size: number): number; sounds(text: number): number }

/** eSpeak NG as scripts/espeak/ builds it: one file with the rules for British English, which asks nothing of the outside but the time. What it is told as “no” here is for files, and it has none. */
export async function startEspeak(module: WebAssembly.Module): Promise<Sounds> {
  const view = () => new DataView(e.memory.buffer), NO = 8, no = () => NO;
  const wasi = {
    environ_sizes_get: (count: number, size: number) => { view().setUint32(count, 0, true); view().setUint32(size, 0, true); return 0; }, environ_get: () => 0,
    clock_time_get: (_id: number, _precision: bigint, at: number) => { view().setBigUint64(at, BigInt(Date.now()) * 1_000_000n, true); return 0; },
    proc_exit: (code: number) => { throw new Error(`eSpeak NG ended (${code}).`); },
  };
  const all = Object.fromEntries(WebAssembly.Module.imports(module).map(({ name }) => [name, no]));
  const e = (await WebAssembly.instantiate(module, { wasi_snapshot_preview1: { ...all, ...wasi } })).exports as unknown as Espeak;
  e._initialize();
  const problem = e.start();
  if (problem) throw new Error(`eSpeak NG did not start (${problem}).`);
  return sentence => {
    const text = new TextEncoder().encode(`${sentence.replaceAll('\0', '')}\0`), at = e.room(text.length);
    if (!at) throw new Error('eSpeak NG has no memory left.');
    new Uint8Array(e.memory.buffer).set(text, at);
    const from = e.sounds(at), bytes = new Uint8Array(e.memory.buffer);
    return new TextDecoder().decode(bytes.slice(from, bytes.indexOf(0, from)));
  };
}
