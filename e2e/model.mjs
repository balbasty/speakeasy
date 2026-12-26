// The large model of the check trial, for its tests: read from a folder that holds the files as on Hugging Face, and served by the test's own site.
import { closeSync, fstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { option } from './serve.mjs';

const folder = option('--models'), REPO = 'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX';
if (!folder) throw new Error(`--models <folder> is missing. It must hold ${REPO}/onnx/model_quantized.onnx, onnx/model_q4.onnx and vocab.json`);
const HOST = 'https://huggingface.co/';
/** Makes the page ask the test's site instead of Hugging Face. `state.stopAt`: how many bytes to send before the connection breaks. */
export function modelHost(site, base) {
  const state = { asked: [], stopAt: Infinity, ranges: true };
  site.swap = (file, body) => (/\/assets\/.*\.js$/.test(file) ? String(body).replaceAll(HOST, `${base}hf/`) : body);
  site.answer = (path, req, res, headers) => {
    const name = /^\/hf\/.*\/resolve\/[0-9a-f]{40}\/(vocab\.json|onnx\/\w+\.onnx)$/.exec(path)?.[1];
    if (!name) return false;
    const file = join(folder, REPO, name), from = state.ranges ? Number(/^bytes=(\d+)-$/.exec(req.headers.range ?? '')?.[1] ?? 0) : 0;
    state.asked.push(`${name} ${from}`);
    if (name === 'vocab.json') { res.writeHead(200, headers).end(readFileSync(file)); return true; }
    const fd = openSync(file, 'r'), size = fstatSync(fd).size, piece = Buffer.alloc(1 << 20);
    res.writeHead(from ? 206 : 200, { ...headers, 'content-type': 'application/octet-stream', 'content-length': size - from, ...(from && { 'content-range': `bytes ${from}-${size - 1}/${size}` }) });
    let at = from;
    const more = () => {
      for (;;) {
        if (at - from >= state.stopAt) { closeSync(fd); res.destroy(); return; }
        const n = readSync(fd, piece, 0, piece.length, at);
        if (!n) { closeSync(fd); res.end(); return; }
        at += n;
        if (!res.write(Buffer.from(piece.subarray(0, n)))) { res.once('drain', more); return; }
      }
    };
    more();
    return true;
  };
  return state;
}
