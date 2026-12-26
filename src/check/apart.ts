/**
 * Takes the plan of a model out of its file and leaves the weights where they are.
 *
 * An ONNX file holds a graph and, inside it, the weights. Given such a file whole, the engine first copies it and then unpacks it, so for a while it
 * has everything twice. Given the graph alone, with a note of where in the file each weight is, it fetches them one by one.
 * The format is that of protobuf: a row of fields, each with a number, a type and, for type 2, a length.
 */
export type Read = (from: number, to: number) => Uint8Array;
/**
 * The plan of our model takes thousands of small pieces, close together. In Safari's engine each reading of a Blob takes half a millisecond or more, so they come from
 * larger ones. Each piece is a copy: nothing keeps a large one alive.
 */
export function nearby(read: Read, size: number, window = 65536): Read {
  let last: Uint8Array = new Uint8Array(0), base = 0;
  return (from, to) => {
    if (to - from > window) return read(from, to);
    if (from < base || to > base + last.length) { base = from; last = read(from, Math.min(from + window, size)); }
    return last.slice(from - base, to - base);
  };
}
const BIG = 1024; // smaller ones stay in the graph: the engine needs some of them to understand it

function* fields(read: Read, from: number, to: number): Generator<{ field: number; start: number; body: number; end: number }> {
  let window: Uint8Array = new Uint8Array(0), base = 0;
  const byte = (at: number) => { if (at < base || at >= base + window.length) { base = at; window = read(at, Math.min(at + 4096, to)); } if (at >= to) throw new Error('The model file is cut short.'); return window[at - base]!; };
  for (let at = from; at < to;) {
    const start = at, varint = () => { let x = 0, scale = 1; for (let i = 0; i < 10; i++) { const b = byte(at++); x += (b & 127) * scale; if (b < 128) return x; scale *= 128; } throw new Error('The model file has a number that is too long.'); };
    const key = varint(), type = key % 8, field = Math.floor(key / 8), length = type === 2 ? varint() : 0, body = at;
    if (type === 0) varint(); else if (type === 1) at += 8; else if (type === 5) at += 4; else if (type === 2) at += length; else throw new Error('The model file has an unknown type.');
    if (at > to) throw new Error('The model file is cut short.');
    yield { field, start, body, end: at };
  }
}
const varint = (x: number) => { const out: number[] = []; for (; x > 127; x = Math.floor(x / 128)) out.push(x % 128 + 128); return [...out, x]; };
const text = new TextEncoder();
const block = (field: number, ...parts: (Uint8Array | number[])[]): Uint8Array => { const size = parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array([...varint(field * 8 + 2), ...varint(size), ...new Uint8Array(size)]); let at = out.length - size; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const entry = (key: string, value: string | number) => block(13, block(1, text.encode(key)), block(2, text.encode(String(value))));

// ModelProto.graph is field 7, GraphProto.initializer 5. In TensorProto, raw_data is 9, external_data 13, and data_location 14 with 1 for “elsewhere”.
export function apart(file: Read, size: number, name: string): Uint8Array<ArrayBuffer> {
  const read = nearby(file, size);
  const whole: Uint8Array[] = [];
  for (const m of fields(read, 0, size)) {
    if (m.field !== 7) { whole.push(read(m.start, m.end)); continue; }
    const graph: Uint8Array[] = [];
    for (const g of fields(read, m.body, m.end)) {
      const raw = g.field === 5 && g.end - g.body > BIG ? [...fields(read, g.body, g.end)] : [], data = raw.find(f => f.field === 9);
      graph.push(data && data.end - data.body >= BIG ? block(5, ...raw.filter(f => f !== data).map(f => read(f.start, f.end)), entry('location', name), entry('offset', data.body), entry('length', data.end - data.body), [14 * 8, 1]) : read(g.start, g.end));
    }
    whole.push(block(7, ...graph));
  }
  const out = new Uint8Array(whole.reduce((n, p) => n + p.length, 0)); let at = 0;
  for (const p of whole) { out.set(p, at); at += p.length; }
  return out;
}
