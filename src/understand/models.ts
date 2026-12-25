import { MODELS } from '../models.ts';
import type { FileCheck, Model } from '../models.ts';

/** `hear` writes down what was said. `match` turns a sentence into numbers, so that sentences with the same meaning are close. */
export type Role = 'hear' | 'match';
export type Source = Pick<Model, 'repo' | 'revision' | 'licence' | 'files'>;
export const SOURCES: Record<Role, Source> = {
  hear: MODELS.find(m => m.id === 'moonshine-base')!,
  match: {
    repo: 'Xenova/e5-small-v2', revision: '02af79985278377e65c724a76275707cb0333c70', licence: 'MIT', // an ONNX copy of intfloat/e5-small-v2
    files: {
      'tokenizer.json': [711396, 'd241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66'],
      'tokenizer_config.json': [366, '9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3'],
      'config.json': [598, 'a45cbfdbc729148119afa0284a366fcaea47522a260790a02cd8aafba9fd5896'],
      'onnx/model_quantized.onnx': [34014367, '7d9092cb25f2bd1c023b7e8d2aa459044a02030ac880e5a59fdaf27af69f1ded'],
    } satisfies Record<string, FileCheck>,
  },
};
export const sizeOf = (r: Role) => Object.values(SOURCES[r].files).reduce((a, [size]) => a + size, 0);

/** Our own site serves the model files in parts, each named after its SHA-256. scripts/model-files.mjs puts them there. */
export const partPath = (hash: string) => `models/${hash}.bin`;
/** Not shared with the trial page, whose “delete” button would empty it. */
export const CACHE = 'speakeasy:models';
/** Takes the saved models off the device. “Delete everything” has to call this too. */
export const deleteModels = () => caches.delete(CACHE);
