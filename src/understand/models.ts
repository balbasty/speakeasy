import { EXAMINER_CACHE } from '../config.ts';
import { MODELS } from '../models.ts';
import type { FileCheck, Model } from '../models.ts';

/** `hear` writes down what was said. `match` turns a sentence into numbers, so that sentences with the same meaning are close. */
export type Role = 'hear' | 'match';
export type Source = Pick<Model, 'repo' | 'revision' | 'licence' | 'files'>;
/** Two speech models to choose from: the larger one hears better, the smaller one needs less memory. */
export const SPEECH = ['moonshine-base', 'moonshine-tiny'] as const;
export type Speech = (typeof SPEECH)[number];
const MATCH: Source & { id: string } = {
  id: 'e5-small',
  repo: 'Xenova/e5-small-v2', revision: '02af79985278377e65c724a76275707cb0333c70', licence: 'MIT', // an ONNX copy of intfloat/e5-small-v2
  files: {
    'tokenizer.json': [711396, 'd241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66'],
    'tokenizer_config.json': [366, '9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3'],
    'config.json': [598, 'a45cbfdbc729148119afa0284a366fcaea47522a260790a02cd8aafba9fd5896'],
    'onnx/model_quantized.onnx': [34014367, '7d9092cb25f2bd1c023b7e8d2aa459044a02030ac880e5a59fdaf27af69f1ded'],
  } satisfies Record<string, FileCheck>,
};
export const sourceOf = (role: Role, speech: Speech): Source & { id: string } => (role === 'match' ? MATCH : MODELS.find(m => m.id === speech)!);
/** Every model our site serves, if the build could get it. */
export const SOURCES: (Source & { id: string })[] = [...SPEECH.map(s => sourceOf('hear', s)), MATCH];
/** The release of our repository that holds the parts of these models. New models need a new one: change it here and in .github/workflows/store-model-files.yml. */
export const RELEASE = 'models-1';
export const sizeOf = (role: Role, speech: Speech) => Object.values(sourceOf(role, speech).files).reduce((a, [size]) => a + size, 0);

/** Our own site serves the model files in parts, each named after its SHA-256. scripts/model-files.mjs puts them there. */
export const partPath = (hash: string) => `models/${hash}.bin`;
/** Written by the build: the ids of the models that the site has, and for the others the reason. */
export interface Status { available: string[]; missing: Record<string, string> }
export const STATUS_PATH = 'models/status.json';
export function readStatus(x: unknown): Status | null {
  const { available, missing } = (x ?? {}) as Partial<Status>, text = (y: unknown) => typeof y === 'string';
  return Array.isArray(available) && available.every(text) && typeof missing === 'object' && missing && Object.values(missing).every(text) ? { available, missing } : null;
}
/** The speech models to offer. None at all without the model that compares sentences. */
export const speechIn = (s: Status | null): Speech[] => (s?.available.includes(MATCH.id) ? SPEECH.filter(id => s.available.includes(id)) : []);
/** Takes the saved models off the device. */
export const deleteModels = () => caches.delete(EXAMINER_CACHE);
