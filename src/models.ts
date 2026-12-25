export type Engine = 'wasm' | 'webgpu';
export type ModelId = 'moonshine-tiny' | 'moonshine-base' | 'ipa';

/** Exact size in bytes and SHA-256 of a file at the pinned revision. A file that differs is refused. */
export type FileCheck = readonly [size: number, sha256: string];
/** Large files are checked and saved in parts of this size, so a phone never needs a second copy of a whole file in memory. */
export const PART = 16 * 1024 * 1024;
export interface Model { id: ModelId; name: string; about: string; repo: string; revision: string; licence: string; files: Record<string, FileCheck>; /** The one file that depends on where the model runs. */ varies?: Record<Engine, FileCheck> }

const moonshine = {
  'tokenizer.json': [3761754, '7b913404bdd039af4756783218af4440bc07fb7d6d8258d677e34f95b3ec416f'],
  'tokenizer_config.json': [135735, 'edaee394565d428ea98a663ae7209cdcfeefc5585c42d7a570ff7c986df2cd15'],
  'generation_config.json': [147, 'f9b3f711b57be7def2e50a8942f64f36ee0a55fad5b84ff93a687b6c5bcc1d44'],
  'preprocessor_config.json': [128, 'fa43a7017ef85cd1d0fba0d9aae77c8adb16990ae6f11115631f41ec5d8aa679'],
} satisfies Record<string, FileCheck>;

/** On a processor the 8-bit file is about three times faster than the smaller 4-bit one. On a graphics chip 4-bit is the usual choice. */
export const IPA_FILE: Record<Engine, string> = { wasm: 'onnx/model_quantized.onnx', webgpu: 'onnx/model_q4.onnx' };

export const MODELS: Model[] = [
  {
    id: 'moonshine-tiny', name: 'Moonshine tiny', about: 'Writes down the words it hears. The smallest and fastest.', licence: 'MIT',
    repo: 'onnx-community/moonshine-tiny-ONNX', revision: 'a6da1241cd305dcd64eab1edbd615f2bb9aabb95',
    files: {
      ...moonshine,
      'config.json': [921, '558e1e02069137c796ace1e50c48d8fe451f04a295929138e6bea885517f0edb'],
      'onnx/encoder_model_quantized.onnx': [7937661, 'c6fc4b7bc5af75c0591fd157a1f3829b533d18e9769a888fd95a62e470dd4f4a'],
      'onnx/decoder_model_merged_quantized.onnx': [20243286, 'eed87831c3a6103534aae7d47a5d485025c659a1323901513961c39fe8a1a367'],
    },
  },
  {
    id: 'moonshine-base', name: 'Moonshine base', about: 'Writes down the words it hears. Larger, and usually more accurate.', licence: 'MIT',
    repo: 'onnx-community/moonshine-base-ONNX', revision: 'b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad',
    files: {
      ...moonshine,
      'config.json': [922, 'fab7241d1e9fc6c2370c4c6dfb5da79bb54d67ed9ab6b507ac51d29d2abe01d1'],
      'onnx/encoder_model_quantized.onnx': [20513063, '1dd9ab0a7f987113d30affcba5a068d11c8f90fa0223caa3e491ade431ad9751'],
      'onnx/decoder_model_merged_quantized.onnx': [42498870, 'cc9f3cd6698a369c6008b41aa60aa3fb3322e7f03c9bdf19d8e6b7200afca4f3'],
    },
  },
  {
    id: 'ipa', name: 'Wav2Vec2 sounds', about: 'Hears sounds, not words, and compares them with the two words. Very large: it may be too much for a phone.', licence: 'Apache 2.0',
    repo: 'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX', revision: 'c69750f5043e5e1f8a71ab95dd3b98338c280c92',
    files: {
      'vocab.json': [4637, 'd732ab2456c0c017930001dc9af0b41b3b93d25b2eb9740bf9d925508d7d87d0'],
    },
    varies: {
      wasm: [317712852, '3d1479b5c70836645a4310902479f7f7e8bbc8c16c58745d918804f4f6f9d120'],
      webgpu: [241691639, 'f020386a4f730675b59f833af1581c7a0fa2f1e1c48adcf526e5c3c96115f772'],
    },
  },
];

export const filesFor = (m: Model, engine: Engine): Record<string, FileCheck> => ({ ...m.files, ...(m.varies && { [IPA_FILE[engine]]: m.varies[engine] }) });
export const modelSize = (m: Model, engine: Engine) => Object.values(filesFor(m, engine)).reduce((a, [size]) => a + size, 0);
export const megabytes = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;
