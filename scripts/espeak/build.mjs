// Builds src/trial-chat/piper/espeak.wasm from the source of eSpeak NG: node scripts/espeak/build.mjs <empty folder>
// It needs git, cmake, a C++ compiler for this computer (which makes the data) and Zig 0.13.0 (`pip install ziglang==0.13.0`; ZIG="python3 -m ziglang" if `zig` is not there).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESPEAK } from '../../src/trial-chat/piper/espeak-source.ts';

const work = resolve(process.argv[2] ?? ''), here = fileURLToPath(new URL('.', import.meta.url)), source = join(work, 'espeak-ng'), native = join(work, 'native'), VOICE = 'gmw/en-gb-x-rp', DATA = '/e';
if (!process.argv[2]) throw new Error('Say in which folder to work');
const run = (command, ...args) => execFileSync(command, args, { stdio: 'inherit' }), [zig, ...before] = (process.env.ZIG ?? 'zig').split(' ');
mkdirSync(work, { recursive: true });
run('git', 'clone', '--no-checkout', '--filter=blob:none', ESPEAK.repo, source); run('git', '-C', source, 'checkout', '--detach', ESPEAK.commit);
run('cmake', '-S', source, '-B', native, '-DCMAKE_BUILD_TYPE=Release', '-DUSE_LIBPCAUDIO=OFF', '-DUSE_MBROLA=OFF', '-DUSE_ASYNC=OFF', '-DBUILD_SHARED_LIBS=OFF'); run('cmake', '--build', native, '-j4', '--target', 'data');

// Only what British English needs.
const files = { phondata: 'phondata', phonindex: 'phonindex', phontab: 'phontab', intonations: 'intonations', en_dict: 'en_dict', [`lang/${VOICE}`]: 'lang/gmw/en-GB-x-rp' };
writeFileSync(join(work, 'files.h'), `${Object.values(files).map((f, i) => `static const unsigned char f${i}[] = {${[...readFileSync(join(native, 'espeak-ng-data', f))].join()}};`).join('\n')}
#define FILES ${Object.keys(files).length}
#define DATA "${DATA}"
#define VOICE "${VOICE}"
static const struct { const char *path; const unsigned char *bytes; unsigned long size; } files[] = {${Object.keys(files).map((f, i) => `{ DATA "/${f}", f${i}, sizeof f${i} }`).join(', ')}};
`);
writeFileSync(join(work, 'config.h'), `${['HAVE_MKSTEMP', 'HAVE_NBTOOL_CONFIG_H', 'HAVE_DECL_OPTRESET', 'HAVE_SYS_ENDIAN_H', 'USE_ASYNC', 'USE_KLATT', 'USE_LIBPCAUDIO', 'USE_LIBSONIC', 'USE_MBROLA', 'USE_SPEECHPLAYER'].map(n => `#define ${n} 0\n`).join('')}#define HAVE_ISWBLANK 1\n#define PACKAGE_VERSION "${ESPEAK.version}"\n`);
const lib = 'common mnemonics error ieee80 compiledict dictionary encoding intonation langopts numbers phoneme phonemelist readclause setlengths soundicon spect ssml synthdata synthesize tr_languages translate translateword voices wavegen speech espeak_api'.split(' ').map(f => join(source, 'src/libespeak-ng', `${f}.c`)), ucd = 'case categories ctype proplist scripts tostring'.split(' ').map(f => join(source, 'src/ucd-tools/src', `${f}.c`));
const flags = ['-target', 'wasm32-wasi', '-Oz', '-fwrapv', '-w', '-D_WASI_EMULATED_SIGNAL', `-I${work}`, `-I${join(source, 'src/include')}`, `-I${join(source, 'src/ucd-tools/src/include')}`, '-DLIBESPEAK_NG_EXPORT=1', `-DPATH_ESPEAK_DATA="${DATA}"`], objects = [];
const compile = (file, ...more) => { const o = join(work, `${objects.length}.o`); run(zig, ...before, 'cc', ...flags, ...more, '-c', file, '-o', o); objects.push(o); };
for (const f of lib) compile(f, '-Dfopen=data_fopen', '-Dstat=data_stat', '-Dopendir=data_opendir', '-Dtmpnam=data_tmpnam');
for (const f of ucd) compile(f);
compile(join(here, 'bridge.c'));
run(zig, ...before, 'cc', '-target', 'wasm32-wasi', '-Oz', '-s', '-mexec-model=reactor', '-lwasi-emulated-signal', '-Wl,--stack,1048576', ...objects, '-o', fileURLToPath(new URL('../../src/trial-chat/piper/espeak.wasm', import.meta.url)));
console.log('SHA-256 for espeak-source.ts:', createHash('sha256').update(readFileSync(fileURLToPath(new URL('../../src/trial-chat/piper/espeak.wasm', import.meta.url)))).digest('hex'));
