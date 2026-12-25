// Makes licences/litert-lm-notices.txt: node scripts/litert-notices.mjs. Run it again after an update of @litert-lm/core, and look at the lists below.
// The package has no notices of its own, though its WebAssembly holds work by many others. The Rust list is read from the engine files,
// which name the source of their parts. The other list was made by hand from the same names. Google builds the engine from its own copies,
// so the exact versions are not public: a text comes from the version that the public code asks for, or else from the newest of its series.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url)), core = `${root}node_modules/@litert-lm/core`;
const { version } = JSON.parse(readFileSync(`${core}/package.json`, 'utf8')), RAW = 'https://raw.githubusercontent.com', LM = `${RAW}/google-ai-edge/LiteRT-LM/v${version}`;
const get = url => execFileSync('curl', ['-fsSL', '--retry', '3', url], { maxBuffer: 1e9 }); // curl knows the proxy of the machine

// Parts in C and C++, at the versions of LiteRT-LM's WORKSPACE file or of the TensorFlow that it names.
const TF = '2b1a2b68725aa6363c5d6c31ab131eb489a9e124';
const C = [
  ['LiteRT', `google-ai-edge/LiteRT/e12b78b3e474e4e6f35cb9d15258d3f4b6d9c765/LICENSE`], ['ML Drift', 'google-ai-edge/ml-drift/22c0ba79714537e735efaa5cbb79589f066d5c95/LICENSE'],
  ['TensorFlow Lite', `tensorflow/tensorflow/${TF}/LICENSE`], ['XNNPACK', 'google/XNNPACK/3d9b1d60035b59d6808abe82ca1ae5bfc05df5a0/LICENSE'], ['pthreadpool', 'google/pthreadpool/main/LICENSE'],
  ['cpuinfo', 'pytorch/cpuinfo/783a616b2197d7e48d6507210d1d0009fbf1f590/LICENSE'], ['FP16', 'Maratyszcza/FP16/4dfe081cf6bcd15db339cf2680b9281b8451eeb3/LICENSE'], ['FXdiv', 'Maratyszcza/FXdiv/master/LICENSE'],
  ['ruy', 'google/ruy/2af88863614a8298689cc52b1a47b3fcad7be835/LICENSE'], ['gemmlowp', 'google/gemmlowp/master/LICENSE'], ['FarmHash', 'google/farmhash/0d859a811870d10f53a594927d0d0b97573ad06d/COPYING'],
  ['OouraFFT', 'petewarden/OouraFFT/v1.0/readme.txt'], ['FlatBuffers', 'google/flatbuffers/master/LICENSE'], ['Protocol Buffers', 'protocolbuffers/protobuf/v34.1/LICENSE'], ['Abseil', 'abseil/abseil-cpp/20260526.0/LICENSE'],
  ['TCMalloc', 'google/tcmalloc/master/LICENSE'], ['RE2', 'google/re2/927f5d53caf8111721e734cf24724686bb745f55/LICENSE'], ['SentencePiece', 'google/sentencepiece/v0.2.2/LICENSE'],
  ['Darts-clone', 's-yata/darts-clone/master/COPYING.md'], ['tokenizers-cpp', 'mlc-ai/tokenizers-cpp/v0.1.1/LICENSE'], ['JSON for Modern C++', 'nlohmann/json/v3.12.0/LICENSE.MIT'],
  ['miniaudio', 'mackron/miniaudio/0.11.22/LICENSE'], ['stb', 'nothings/stb/f58f558c120e9b32c217290b80bad1a0729fbb2c/LICENSE'], ['zlib', 'madler/zlib/v1.3.1/LICENSE'], ['OpenCL headers', 'KhronosGroup/OpenCL-Headers/main/LICENSE'],
  ['Emscripten', 'emscripten-core/emscripten/main/LICENSE'], ['musl', 'emscripten-core/emscripten/main/system/lib/libc/musl/COPYRIGHT'], ['LLVM libc++, libc++abi and compiler-rt', 'llvm/llvm-project/main/LICENSE.TXT'],
  ['The Rust standard library', 'rust-lang/rust/master/LICENSE-MIT'], ['ANTLR', 'antlr/antlr4/dev/LICENSE.txt'],
].map(([name, at]) => ({ name, files: [[`${RAW}/${at}`, null]] }));
C.push({ name: 'Eigen. It is under the Mozilla Public License 2.0. Its source code is at https://gitlab.com/libeigen/eigen', files: [['https://gitlab.com/libeigen/eigen/-/raw/master/COPYING.MPL2', null]] });

// Rust crates: those that the engine files name, and small ones that these are built with, which leave no name.
const QUIET = 'bitflags bumpalo bytemuck byteorder cfg-if crossbeam-utils either equivalent esaxx-rs foldhash getrandom iana-time-zone itertools libc lock_api log minimal-lexical monostate nom num-traits ppv-lite86 rand_core rayon-cond scopeguard strum thiserror typed-arena unicode-normalization-alignments unicode_categories uuid zerocopy'.split(' ');
const seen = new Map(), lock = new Map();
for (const f of readdirSync(`${core}/wasm`)) if (f.endsWith('.wasm')) for (const [, n, v] of readFileSync(`${core}/wasm/${f}`, 'latin1').matchAll(/third_party\/rust\/([a-z0-9_]+)\/v([0-9_]+)\//g)) seen.set(`${n} ${v}`, [n, v.replace('_', '.')]);
for (const [, n, v] of String(get(`${LM}/Cargo.lock`)).matchAll(/name = "(.*?)"\nversion = "(.*?)"/g)) lock.set(n.replaceAll('-', '_'), [...(lock.get(n.replaceAll('-', '_')) ?? []), [n, v]]);
const order = (a, b) => a.split('.').map(Number).reduce((r, x, i) => r || x - Number(b.split('.')[i]), 0);
/** The registry spells some names with a dash and some without. */
function newest(name, series) {
  for (const n of new Set([name, name.replaceAll('_', '-'), name.replace('_', '-')])) try {
    const all = String(get(`https://index.crates.io/${n.length < 4 ? `${n.length}/${n[0]}` : `${n.slice(0, 2)}/${n.slice(2, 4)}`}/${n}`)).trim().split('\n').map(l => JSON.parse(l)).filter(x => !x.yanked && !/[-+]/.test(x.vers) && (!series || x.vers.startsWith(`${series}.`)));
    if (all.length) return [n, all.map(x => x.vers).sort(order).at(-1)];
  } catch { /* the next spelling */ }
  throw new Error(`No crate ${name} ${series ?? ''}`);
}
/** The files at the top of a .crate, which is a gzipped tar. */
function* unpack(tar) { for (let at = 0; tar[at];) { const s = (a, n) => tar.toString('utf8', at + a, at + a + n).replace(/\0.*$/s, ''), size = parseInt(s(124, 12), 8) || 0; yield [`${s(345, 155) ? `${s(345, 155)}/` : ''}${s(0, 100)}`.replace(/^[^/]+\//, ''), tar.subarray(at + 512, at + 512 + size)]; at += 512 + Math.ceil(size / 512) * 512; } }
function crate([name, version]) {
  const url = `https://static.crates.io/crates/${name}/${name}-${version}.crate`, files = [...unpack(gunzipSync(get(url)))].map(([f, b]) => [f, String(b)]);
  const licence = /^license = "(.*?)"/m.exec(files.find(([f]) => f === 'Cargo.toml')[1])?.[1] ?? 'see its text';
  let texts = files.filter(([f]) => /^(licen[sc]e|copying|copyright|notice|unlicense)[^/]*$/i.test(f));
  if (/\bOR\b|\//.test(licence) && /MIT/.test(licence) && texts.some(([f]) => /mit/i.test(f))) texts = texts.filter(([f]) => !/apache|unlicense|copying|zlib|bsd/i.test(f)); // it lets us choose, and we take MIT
  return { name: `${name} ${version} (Rust). Licence: ${licence}`, files: texts.map(([f, t]) => [`${url}, file ${f}`, t]) };
}
const crates = [...[...seen.values()].map(([n, v]) => lock.get(n)?.find(x => `${x[1]}.`.startsWith(`${v}.`)) ?? newest(n, v)), ...QUIET.map(n => lock.get(n.replaceAll('-', '_'))?.at(-1) ?? newest(n))].sort(([a], [b]) => a.localeCompare(b)).map(crate);

const same = new Map(), bare = [], LINE = '-'.repeat(72);
for (const part of [...C, ...crates]) {
  if (!part.files.length) bare.push(part.name);
  for (const [from, text] of part.files) {
    const t = (text ?? String(get(from))).replace(/\r\n/g, '\n').replace(/^(?:[ \t]*\n)+/, '').trimEnd(), key = t.replace(/\s+/g, ' ');
    if (!same.has(key)) same.set(key, { text: t, of: [] });
    same.get(key).of.push(`${part.name}\n  ${from}`);
  }
}
const out = `Parts of the engine LiteRT-LM ${version}

The engine comes without a list of its parts. We made this one from the names inside its files. The exact versions are not public, so a text may be from a version near the one inside.

${[...same.values()].map(({ text, of }) => `${of.join('\n')}\n\n${text}`).join(`\n\n${LINE}\n\n`)}${bare.length ? `\n\n${LINE}\n\nThe packages of these hold no licence text:\n\n${bare.join('\n')}` : ''}
`;
writeFileSync(`${root}licences/litert-lm-notices.txt`, out);
console.log(`${C.length + crates.length} parts, ${same.size} texts, ${out.length} letters. Without a text: ${bare.join('; ') || 'none'}`);
