import { EXAMINER_ANSWERS, SOUND_CHECK } from './config.ts';

/**
 * Everything in this site that other people made. The credits page and third-party.txt are both made from this list.
 * To add something, add one object. The build stops if it bundles a package that no entry names.
 */
export const PLACES = {
  everywhere: 'In the app, and on the pages “The listening examiner” and “Free conversation”.', app: 'In the app.',
  trials: EXAMINER_ANSWERS ? 'On the pages “The listening examiner” and “Free conversation”, and in the app if you choose “The examiner answers what you ask”.' : 'Only on the pages “The listening examiner” and “Free conversation”, not in the app.', chat: 'Only on the page “Free conversation”, not in the app.',
} as const;
/** `file`: in node_modules, or in licences/ if the package holds no copy. `until`: where the part that concerns us ends. `from`: the page a file in licences/ was copied from. */
export interface Text { file: string; title?: string; from?: string; until?: string }
export interface Credit {
  /** Its address: #/credits/<id>. */ id: string;
  name: string; what: string; use: string; where: keyof typeof PLACES; licence: string; home: string;
  /** The npm packages it covers. */ packages?: string[];
  /** The ids of the models it covers, in src/models.ts, src/understand/models.ts and src/trial-chat/models.ts. */ models?: string[];
  texts: Text[];
}

const COPIED = 'https://raw.githubusercontent.com';
const ORT = `${COPIED}/microsoft/onnxruntime/8d85527a010e294a26b274749f74294b2a32cec5`; // the commit that onnxruntime-web was built from
const APACHE: Text = { file: 'licences/apache-2.0.txt', from: 'https://www.apache.org/licenses/LICENSE-2.0.txt' };

export const CREDITS: readonly Credit[] = [
  {
    id: 'preact', name: 'Preact', licence: 'MIT', home: 'https://preactjs.com', where: 'everywhere', packages: ['preact'],
    what: 'A small library for making web pages that react when you tap.', use: 'It draws every page and changes what you see when something happens.',
    texts: [{ file: 'node_modules/preact/LICENSE' }],
  },
  {
    id: 'young-serif', name: 'Young Serif', licence: 'SIL Open Font License 1.1', home: 'https://github.com/noirblancrouge/YoungSerif', where: 'everywhere', packages: ['@fontsource/young-serif'],
    what: 'A font: the shapes of the letters.', use: 'We use it for the titles.',
    texts: [{ file: 'node_modules/@fontsource/young-serif/LICENSE' }],
  },
  {
    id: 'cabin', name: 'Cabin', licence: 'SIL Open Font License 1.1', home: 'https://github.com/impallari/Cabin', where: 'everywhere', packages: ['@fontsource-variable/cabin'],
    what: 'A font: the shapes of the letters.', use: 'We use it for all the text that is not a title, like this sentence.',
    texts: [{ file: 'node_modules/@fontsource-variable/cabin/LICENSE' }],
  },
  {
    id: 'kokoro', name: 'Kokoro', licence: 'Apache 2.0', home: 'https://huggingface.co/hexgrad/Kokoro-82M', where: 'everywhere',
    what: 'A model that turns text into speech, made by hexgrad. A small part of what it learned from was recordings from Koniwa (CC BY 3.0) and SIWIS (CC BY 4.0).',
    use: 'It made the voices of the examiner and of the examples, before we published the app. They are called bf_emma, bf_isabella, bf_alice, bf_lily, bm_george, bm_lewis, bm_fable and bm_daniel. The app holds only the finished sounds, not the model.',
    texts: [APACHE],
  },
  {
    id: 'vite', name: 'Vite and Rolldown', licence: 'MIT', home: 'https://vite.dev', where: 'everywhere', packages: ['vite', 'rolldown'],
    what: 'Tools that turn our code into a website.', use: 'They work before we publish the app. A few lines of their own code stay in the site, to load parts of it when they are needed.',
    texts: [{ file: 'node_modules/vite/LICENSE.md', title: 'Vite', until: '# Licenses of bundled dependencies' }, { file: 'node_modules/rolldown/LICENSE', title: 'Rolldown' }],
  },
  {
    id: 'transformers', name: 'Transformers.js', licence: 'Apache 2.0', home: 'https://github.com/huggingface/transformers.js', where: 'trials', packages: ['@huggingface/transformers'],
    what: 'A library from Hugging Face that runs language and speech models in a browser.', use: 'It prepares your voice for the speech models, and turns their answers into words.',
    texts: [{ file: 'node_modules/@huggingface/transformers/LICENSE' }],
  },
  {
    id: 'tokenizers', name: 'Tokenizers.js', licence: 'Apache 2.0', home: 'https://github.com/huggingface/tokenizers.js', where: 'trials', packages: ['@huggingface/tokenizers'],
    what: 'A part of Transformers.js that cuts text into small pieces.', use: 'Models read and write these pieces, not whole words. This changes one into the other.',
    texts: [{ file: 'node_modules/@huggingface/tokenizers/LICENSE' }],
  },
  {
    id: 'jinja', name: 'Jinja for JavaScript', licence: 'MIT', home: 'https://github.com/huggingface/huggingface.js/tree/main/packages/jinja', where: 'trials', packages: ['@huggingface/jinja'],
    what: 'A part of Transformers.js that fills in text templates.', use: 'It comes with Transformers.js. Our models do not need it.',
    texts: [{ file: 'node_modules/@huggingface/jinja/LICENSE' }],
  },
  {
    id: 'onnxruntime', name: 'ONNX Runtime', licence: 'MIT', home: 'https://onnxruntime.ai', where: 'everywhere', packages: ['onnxruntime-web', 'onnxruntime-common'],
    what: 'An engine from Microsoft that does the calculations of a model. It holds work by many other people, so its list of notices is long.', use: 'It runs the models on your own device, so your voice is not sent anywhere.',
    texts: [{ file: 'licences/onnxruntime.txt', title: 'ONNX Runtime', from: `${ORT}/LICENSE` }, { file: 'licences/onnxruntime-notices.txt', title: 'The notices of ONNX Runtime', from: `${ORT}/ThirdPartyNotices.txt` }],
  },
  {
    id: 'moonshine', name: 'Moonshine', licence: 'MIT', home: 'https://github.com/moonshine-ai/moonshine', where: 'trials', models: ['moonshine-tiny', 'moonshine-base'],
    what: 'Two speech models from Moonshine AI, one tiny and one larger.', use: 'They write down the words that you say.',
    texts: [{ file: 'licences/moonshine.txt', from: `${COPIED}/moonshine-ai/moonshine/main/LICENSE (section 1, which covers the English models)` }],
  },
  {
    id: 'wav2vec2', name: 'Wav2Vec2', licence: 'Apache 2.0', home: 'https://huggingface.co/facebook/wav2vec2-lv-60-espeak-cv-ft', where: 'app', models: ['ipa'],
    what: 'A speech model from Facebook, now Meta. It hears sounds, not words.', use: `It finds out which word was understood. ${SOUND_CHECK ? 'In the app it runs only if you switch on “Check my sounds” and tap “Check it”.' : 'For now, nothing uses it.'}`,
    texts: [APACHE],
  },
  {
    id: 'e5', name: 'E5 small', licence: 'MIT', home: 'https://huggingface.co/intfloat/e5-small-v2', where: 'trials', models: ['e5-small'],
    what: 'A model by researchers at Microsoft that compares the meaning of sentences.', use: 'It finds the prepared reply that suits what you said.',
    texts: [{ file: 'licences/e5.txt', from: `${COPIED}/microsoft/unilm/master/LICENSE` }],
  },
  {
    id: 'litert-lm', name: 'LiteRT-LM', licence: 'Apache 2.0', home: 'https://github.com/google-ai-edge/LiteRT-LM', where: 'chat', packages: ['@litert-lm/core', '@litertjs/utils'],
    what: 'An engine from Google that runs large language models. It holds work by many other people, so its list of notices is long.', use: 'It runs the chat models on the graphics chip of your own computer, so your words are not sent anywhere.',
    texts: [{ ...APACHE, title: 'LiteRT-LM', from: `${COPIED}/google-ai-edge/LiteRT-LM/v0.21.0/LICENSE (the same text)` }, { file: 'licences/litert-lm-notices.txt', title: 'The parts of LiteRT-LM', from: 'the addresses in the text, by scripts/litert-notices.mjs' }],
  },
  {
    id: 'gemma', name: 'Gemma 4', licence: 'Apache 2.0', home: 'https://huggingface.co/google/gemma-4-E2B-it', where: 'chat', models: ['e2b', 'e4b'],
    what: 'Two language models from Google DeepMind, E2B and the larger E4B.', use: 'They play the examiner in a conversation. Your computer gets them from Hugging Face, and only if you ask for them.',
    texts: [APACHE],
  },
];

/** What we only work with. None of it is sent to the reader, so it needs no licence text. */
export const TOOLS: readonly { name: string; use: string; licence: string }[] = [
  { name: 'TypeScript', use: 'finds mistakes in our code', licence: 'Apache 2.0' },
  { name: 'Vite', use: 'turns our code into a website. A few lines of it stay in the site, so it has a tab too', licence: 'MIT' },
  { name: 'Vitest', use: 'tests small parts of the app', licence: 'MIT' },
  { name: 'Playwright', use: 'tests the whole app in a real browser', licence: 'Apache 2.0' },
  { name: 'Node.js types', use: 'tells TypeScript what Node.js can do', licence: 'MIT' },
  { name: 'Kokoro.js', use: 'ran the Kokoro model when we made the voices', licence: 'Apache 2.0' },
  { name: 'FFmpeg', use: 'turned those voices into small sound files', licence: 'LGPL 2.1 or later, some parts GPL 2 or later' },
];
